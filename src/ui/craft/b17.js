// B-17G Flying Fortress: switches and the start of four engines one after the other, and the Cyclone with starter and turbocharger as a cutaway drawing.
(() => {
  'use strict';
  const { pc, all, some, fuels } = PlaneKit;

  const SIDE = ['left outer', 'left inner', 'right inner', 'right outer'], near10 = v => Math.round(v / 10) * 10, E = (s, k) => s.engines[k - 1], runs = s => s.engines.filter(e => e.running).length;
  const strokes = (s, k) => Math.min(3, Math.round(E(s, k).prime + 0.2)), primed = (s, u, k) => { const e = E(s, k); u['primed' + k] = e.running || e.prime > 2.5 || !!(u['primed' + k] && e.prime > 0.8); return u['primed' + k]; };
  const awake = (s, k) => { const e = E(s, k); return e.running || e.meshed || e.wheel > 3; };
  // The same three moves for every engine: wind up and prime, engage, give it petrol.
  const mesh = (k, de) => ({ do: `Engine ${k}: Mesh at 90 %`, de, c: ['mesh' + k], ready: s => E(s, k).wheel >= 90, now: s => pc(E(s, k).wheel), bar: s => E(s, k).wheel / 90, done: s => { const e = E(s, k); return e.running || e.meshed || e.rpm > 90; }, busy: s => `Engine ${k}: the flywheel winds up, ${pc(E(s, k).wheel)}. It takes about 12 seconds.`, ask: `Engine ${k}: press Mesh. The flywheel grips the engine.` });
  const turning = (s, k) => { const e = E(s, k); return e.running ? `Engine ${k} has caught. Listen to it settle.` : e.rpm > 5 && e.prime < 0.5 ? `Engine ${k} turns but does not catch. It wants more petrol: pump the primer.` : `Engine ${k}: the propeller jerks round, one cylinder after the other has to catch.`; };
  const settled = (s, u, k, secs) => { const e = E(s, k), n = 'since' + k; u[n] = e.running ? u[n] || s.t : 0; return u[n] > 0 && s.t - u[n] > secs; }; // a moment to listen before the next one
  const next = (k, wind, bite, feed) => [
    { do: `Engine ${k}: Energize, prime`, de: wind, c: ['starter' + k, 'prime'], want: s => [awake(s, k) ? 'prime' : 'starter' + k], now: s => awake(s, k) ? strokes(s, k) + ' of 3' : '', done: (s, u) => { const p = primed(s, u, k); return p && awake(s, k); }, ask: s => awake(s, k) ? `Engine ${k}: pump the primer three times while the flywheel winds up, ${strokes(s, k)} of 3.` : `Engine ${k}, ${SIDE[k - 1]}: press Energize.` },
    mesh(k, bite),
    { do: `Engine ${k}: Mixture up`, de: feed, c: ['fuel' + k], ready: (s, u) => E(s, k).rpm > 170 && !u['fuel' + k], now: s => near10(E(s, k).rpm) + ' rpm', bar: s => E(s, k).rpm / 600, busy: s => turning(s, k), done: (s, u) => !!u['fuel' + k] && settled(s, u, k, 3), ask: `Engine ${k} fires. Mixture up, before the primer petrol is used up.` },
  ];

  Planes.b17 = {
    name: 'Boeing B-17G Flying Fortress', engine: '4 x Wright R-1820-97 Cyclone, nine cylinders and a turbocharger each', fact: 'Each engine has almost 30 litres and 1,200 horsepower. Its exhaust drives a turbocharger under the wing.',
    count: 4, sides: SIDE, pick: 0, auto: 'Start all four', view: 'front', quit: ['booster', 'turbo'], flight: ['turbo'], offText: 'Mixture off.', noPower: 'No electricity yet. Switch the batteries on first.', warmSet: { apu: 1, mags: 1, booster: 1, fuel1: 1, fuel2: 1, fuel3: 1, fuel4: 1 },
    views: [['front', 'In front', [17, -3]], ['beside', 'Beside engine 1', [4.5, -16.2]], ['behind', 'Behind', [-21, -9]], ['cockpit', 'Cockpit', [4.7, 0]], ['waist', 'Waist gunner', [-6.6, 0]]],
    groups: [
      { title: 'Aircraft', items: [{ c: 'apu', kind: 'toggle', label: 'Batteries', tip: 'Electricity for the starters, the pumps and the instruments.' }, { c: 'mags', kind: 'toggle', label: 'Ignition', tip: 'Two magnetos on every engine, 72 spark plugs in all.' }, { c: 'booster', kind: 'toggle', label: 'Booster pumps', tip: 'Electric pumps in the tanks. The primer needs them, too.' }, { c: 'prime', kind: 'pump', label: 'Primer', tip: 'Hand pump. Sprays raw petrol into the engine you are starting.' }, { c: 'turbo', kind: 'toggle', label: 'Turbos', tip: 'More pressure for all four engines at high power. Off during the start.' }] },
      ...[1, 2, 3, 4].map(k => ({ title: 'Engine ' + k, items: [{ c: 'starter' + k, kind: 'push', label: 'Energize', hold: 1, tip: 'An electric motor winds up a flywheel. It takes about 12 seconds.' }, { c: 'mesh' + k, kind: 'push', label: 'Mesh', tip: 'Couples the spinning flywheel to the engine.' }, { c: 'fuel' + k, kind: 'guard', label: 'Mixture', tip: 'Up: the carburettor gives petrol. Down: none, the engine stops.' }] })),
    ],
    levers: [...[1, 2, 3, 4].map(k => ({ c: 'throttle' + k, label: '' + k, main: 1 })), { c: 'rpm', label: 'Propellers', at: 1, marks: [[0, '1200'], [1, '2500']] }], marks: [[0, 'Idle'], [1, 'Full']],
    side: [{ c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }],
    steps: [
      { do: 'Batteries on', de: ['Leg den Schalter *Batteries* um.', 'Drei dicke Akkus wecken den Bomber auf. Das leise Summen ist ein Umformer. Er macht aus dem Batteriestrom Wechselstrom für die Anzeigen, wie ein Handyladegerät, nur andersherum.'], c: ['apu'], done: (s, u) => u.apu || all(s, e => e.running), ask: 'Switch the batteries on.' },
      { do: 'Ignition on', de: ['Schalte *Ignition* ein.', 'Jetzt sind 72 Zündkerzen scharf, zwei in jedem Zylinder. Fällt eine aus, springt ihre Zwillingsschwester ein. Funken gibt es erst, wenn sich der Motor dreht.'], c: ['mags'], done: (s, u) => u.mags || all(s, e => e.running), ask: 'Ignition on. The spark plugs are live as soon as an engine turns.' },
      { do: 'Booster pumps on', de: ['Schalte *Booster pumps* ein.', 'Kleine Elektropumpen drücken das Benzin aus den Tanks in den Flügeln nach vorn zu den Motoren, so wie du auf eine Ketchupflasche drückst.'], c: ['booster'], done: (s, u) => u.booster || all(s, e => e.running), ask: 'Switch on the booster pumps. They push the petrol forward.' },
      { do: 'Engine 1: Energize', de: ['Drück *Energize* bei Engine 1.', 'Das ist das Besondere an der B-17: Ein kleiner Elektromotor ist zu schwach für den großen. Darum bringt er erst eine Schwungscheibe auf Touren, wie bei einem Spielzeugauto, das du ein paarmal über den Boden ziehst. Der Propeller steht noch still. Hör, wie das Surren langsam steigt.'], c: ['starter1'], done: s => awake(s, 1), ask: 'Engine 1, left outer: press Energize. A flywheel winds up.' },
      { do: 'Engine 1: Primer', de: ['Pump dreimal mit *Primer*, während es surrt.', 'Die Handpumpe spritzt etwas Benzin direkt in die kalten Zylinder. Das kennst du vom Rasenmäher, bei dem man vor dem Start ein paarmal auf den Gummiknopf drückt.'], c: ['prime'], now: s => strokes(s, 1) + ' of 3', done: (s, u) => primed(s, u, 1), ask: s => `Pump the primer three times while the flywheel winds up: ${strokes(s, 1)} of 3.` },
      mesh(1, ['Warte auf 90 %, dann drück *Mesh* bei Engine 1.', 'Nach etwa zwölf Sekunden hat die Scheibe genug Schwung. Mesh hakt sie am Motor ein: ein Schlag, der Propeller ruckt herum, das Surren sackt ab. Wie wenn du auf ein Karussell in voller Fahrt aufspringst, es reißt dich mit.']),
      { do: 'Engine 1: Mixture up', de: ['Sobald es knallt und hustet: *Mixture* bei Engine 1 nach oben.', 'Bis jetzt lebt der Motor nur von den Spritzern aus der Handpumpe. Mixture öffnet ihm die richtige Leitung, so wie ein Baby vom Löffelchen auf den vollen Teller umsteigt. Vergisst du es, geht er nach ein paar Sekunden wieder aus.'], c: ['fuel1'], ready: s => E(s, 1).rpm > 170, now: s => near10(E(s, 1).rpm) + ' rpm', busy: s => turning(s, 1), done: (s, u) => !!u.fuel1, ask: 'It fires. Mixture up, before the primer petrol is used up.' },
      { do: 'Engine 1: wait for idle', de: ['Nichts drücken, nur zuhören.', 'Erst zündet ein Zylinder, dann noch einer, bis alle neun mitmachen. Der Rauch kommt von Benzin und Öl, die noch nicht richtig verbrennen. Öl läuft im Stehen nämlich in die unteren Zylinder, wie der letzte Rest Wasser im Gartenschlauch.'], ready: () => false, now: s => near10(E(s, 1).rpm) + ' rpm', bar: s => E(s, 1).rpm / 600, busy: s => turning(s, 1), done: (s, u) => settled(s, u, 1, 4) },
      ...next(2, ['Drück *Energize* bei Engine 2, dann dreimal *Primer*.', 'Jetzt der innere auf der linken Seite. Immer einer nach dem anderen, sonst gehen die Batterien in die Knie. Im Cockpit hörst du sogar, wie das Summen kurz absackt, so wie das Licht flackert, wenn der Staubsauger angeht.'],
        ['Bei 90 % drück *Mesh* bei Engine 2.', 'Der Schwung reicht nur für ein paar Umdrehungen. Danach schiebt der kleine Elektromotor allein weiter, so mühsam wie du mit dem Rad den Berg hinauf.'],
        ['Sobald es hustet: *Mixture* bei Engine 2 nach oben.', 'Zwei Motoren laufen nie genau gleich schnell. Darum wird es langsam lauter und wieder leiser. Das ist wie bei zwei Blinkern an der Ampel: Mal blinken sie zusammen, mal abwechselnd.']),
      ...next(3, ['Drück *Energize* bei Engine 3, dann dreimal *Primer*.', 'Nummer 3 ist der innere rechts. Beim echten Start stand draußen jemand mit dem Feuerlöscher bereit, falls das Benzin im Auspuff brennt statt im Zylinder. So wie am Lagerfeuer immer ein Eimer Wasser steht.'],
        ['Bei 90 % drück *Mesh* bei Engine 3.', 'Der Propeller ist dreieinhalb Meter groß und muss aus dem Stand herum. Wie eine schwere Drehtür: Der erste Schubs ist der schwerste.'],
        ['Sobald es hustet: *Mixture* bei Engine 3 nach oben.', 'Im Leerlauf klappert und scheppert so ein Sternmotor. Kaltes Metall ist ein klein wenig geschrumpft, darum sitzt noch alles locker, wie Schuhe, die eine Nummer zu groß sind.']),
      ...next(4, ['Drück *Energize* bei Engine 4, dann dreimal *Primer*.', 'Der letzte, ganz rechts außen. Im echten Bomber machen das zwei zusammen: Einer schaut hinaus und ruft, der andere drückt die Schalter. Wie beim Einparken, wenn draußen jemand winkt.'],
        ['Bei 90 % drück *Mesh* bei Engine 4.', 'Zum letzten Mal Schlag, Ruck und Husten. Das Surren hörst du jetzt kaum noch, die anderen drei übertönen es wie ein voller Schulhof ein Flüstern.'],
        ['Sobald es hustet: *Mixture* bei Engine 4 nach oben.', 'Jetzt brummen alle vier, zusammen 36 Zylinder. Wie vier Trommler ohne Dirigent: Jeder schlägt fast, aber nie ganz im gleichen Takt.']),
    ],
    then: [
      { do: 'All four levers up', de: ['Schieb die Hebel *1* bis *4*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist das Gas. Achte auf das langsame Wummern, wah, wah, wah. Schlagen die Propeller gerade zusammen, ist es laut, schlagen sie gegeneinander, wird es leiser, wie Wellen am Strand. Daran hat man Bomber schon erkannt, bevor man sie sah.'], main: 1, done: s => E(s, 1).rpm > 2200 },
      { do: 'Turbos at full throttle', de: ['Lass die Hebel oben und schalte *Turbos* ein.', 'Unter jedem Motor steckt ein Rad im heißen Auspuffstrom, wie eine Weihnachtspyramide über den Kerzen. Es treibt eine Pumpe an, die mehr Luft in die Zylinder presst. Weit oben, wo die Luft dünn ist, ging ohne sie gar nichts. Und weil das Rad den Knall abfängt, klingt die B-17 so weich.'], main: 1, c: ['turbo'], done: s => E(s, 1).turbo > 0.7 },
      { do: 'Take-off or Fly-by', de: ['Drück *Take-off* oder *Fly-by*| links unten|.', 'Take-off: Du stehst neben der Startbahn, und 25 Tonnen kommen gemächlich in Fahrt. Fly-by: Sie kommt von hinten und brummt tief über den Platz, so langsam, dass du sie lange hörst.'], act: 1 },
      { do: 'Shut down: mixture off', de: ['Hebel ganz nach unten, dann alle vier *Mixture* aus. Oder einfach *Shut down* drücken.', 'Ohne Benzin ist der Motor sofort still. Der Propeller trudelt noch aus und federt zum Schluss ein wenig zurück, weil in den Zylindern Luft eingesperrt ist, wie in einer zugehaltenen Luftpumpe.'], main: 1, c: fuels(4), end: 1 },
    ],
    idle: 'All four Cyclones idle, each at its own pace. Push the levers with the mouse or the arrow keys.',
    hear: s => {
      const n = runs(s), t = s.engines.find(e => !e.running && (e.meshed || e.rpm > 12)), w = s.engines.find(e => !e.running && e.wheel > 4), e = s.engines.reduce((a, b) => b.rpm > a.rpm ? b : a);
      if (s.fly !== null) return 'A deep drone that swells and fades: four propellers, each turning a hair faster or slower than the others.';
      if (t) return t.rpm > 110 ? 'Single cylinders bang into the exhaust ring, unevenly, until all nine join in.' : 'The clunk was the flywheel gripping the engine. Its whine sags, because the swing goes into the propeller.';
      if (w) return n ? 'Through the rumble you hear the next flywheel winding up.' : 'The smooth rising whine is a flywheel, wound up to more than 10,000 turns a minute.';
      if (!n) return s.apu.on ? s.booster ? 'A soft hum: the inverter for the instruments and the booster pumps.' : 'A soft hum: the inverter that feeds the instruments.' : 'Cold and quiet.';
      if (s.view === 'cockpit' && e.rpm > 1500) return 'The inner propellers turn an arm\'s length behind your seat. You hear their beat more than the exhausts.';
      if (s.view === 'waist' && e.rpm > 1500) return 'The window beside the gun is open. All four engines are ahead of you, their beat wanders from side to side.';
      if (e.flame > 0.4 && e.inches < 15) return 'Throttles shut: left-over mixture pops in the hot exhaust rings.';
      if (n > 1 && e.rpm < 1100) return 'A loose, clattering rumble. The engines drift in and out of step.';
      if (e.rpm < 1100) return 'Nine cylinders blow into one ring and through a turbine. That takes the bark out of the exhaust.';
      if (e.turbo > 0.6) return 'The soft rush is exhaust leaving the turbines, up to 21,000 turns a minute. Below it 70 blade strokes a second from each propeller.';
      return n > 1 ? 'The slow throb: four propellers slightly out of step, now together, now against each other.' : 'Every bang is worked out from a cylinder that breathes, burns and blows. No recording.';
    },
    dials: [['RPM', 'rpm', 2800, '', 2500], ['Intake', 'inches', 55, ' in'], ['Wheel', 'wheel', 100, ' %']],
    // seen from above: glazed nose, broad tapered wing with round tips, large tailplane, gunner's post in the tail; the thin bars are the four propellers
    body: [[8.0, 0], [7.88, 0.32], [7.45, 0.62], [6.5, 0.88], [5.0, 1.06], [2.6, 1.14], [1.9, 1.3], [1.28, 4.5], [3.52, 4.5], [3.52, 2.84], [3.66, 2.84], [3.66, 6.36], [3.52, 6.36], [3.52, 4.7], [1.24, 4.7], [0.64, 8.9], [2.82, 8.9], [2.82, 7.24], [2.96, 7.24], [2.96, 10.76], [2.82, 10.76], [2.82, 9.1], [0.60, 9.1], [-0.16, 14.3], [-0.5, 15.2], [-1.05, 15.7], [-1.75, 15.8], [-2.35, 15.4], [-2.72, 14.4], [-3.55, 5.0], [-3.95, 1.25], [-4.6, 1.08], [-7.5, 0.98], [-9.6, 0.78], [-10.1, 0.95], [-10.9, 4.0], [-11.4, 6.0], [-11.85, 6.5], [-12.45, 6.55], [-12.85, 6.0], [-13.1, 3.0], [-13.2, 0.55], [-14.3, 0.42], [-14.62, 0.25], [-14.66, 0]],
    pods: [[2.75, 9.0, 3.1], [3.45, 4.6, 3.7], [3.45, -4.6, 3.7], [2.75, -9.0, 3.1]].map(([x, y, l]) => ({ x, y: -y, w: 1.42, l })), box: [19.6, -24, 18.2], tail: null,
    pass: [290, 35, 180, 450], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low over the airfield at 290 km/h, 35 m above your head.', speed: 0.8,
    away: { runway: [330, 40], reach: 640, size: 2.65, turn: 0.20 },
  };

  // --- Wright R-1820 Cyclone: one star of nine cylinders, behind it the exhaust ring, the starter with its flywheel, and the turbocharger under the nacelle ---
  Models.b17 = () => {
    const { PI, TAU, clamp, M4, Mesh } = Geo, { parts, add } = ModelKit.kit(), S = 2.5; // drawing units per metre
    const bore = 0.0778 * S, thr = 0.0873 * S, rod = 0.33 * S, knuckle = 0.066 * S, CASE = 0.66;
    const DECK = 1.20, TOP = 1.68, FOOT = 0.50; // ends of a cylinder, measured from the crankshaft
    const N = Array.from({ length: 9 }, (_, k) => k + 1), lean = c => -(c - 1) / 9 * TAU, MASTER = 1; // cylinder 1 on top, counted clockwise for the pilot, who looks to the left here
    const ORDER = [1, 3, 5, 7, 9, 2, 4, 6, 8], fires = c => ORDER.indexOf(c) / 9; // part of the two turns
    const OPEN = { 1: 1.0, 9: 0.72, 8: 0.25, 7: -0.35 }, HALF = 1.42; // cylinder: middle of the opening, 0 = to the front
    const stand = (c, s = 0) => M4.mul(M4.rotX(lean(c)), M4.mul(M4.rotZ(PI / 2), M4.move(s, 0, 0))); // lathe axis -> cylinder axis
    const spot = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];

    // all nine rods hang on one crank pin: a master rod, eight others on its big end
    const pin = turn => -turn * TAU, master = turn => { const A = lean(MASTER), d = pin(turn) - A; return A - Math.asin(thr * Math.sin(d) / rod); };
    const joint = (c, turn) => { // where a rod starts (y, z), and how far out its piston stands
      const f = pin(turn), A = lean(c), own = c === MASTER, a = master(turn) + A - lean(MASTER), k = own ? 0 : knuckle, L = rod - k, y = thr * Math.cos(f) + k * Math.cos(a), z = thr * Math.sin(f) + k * Math.sin(a), along = y * Math.cos(A) + z * Math.sin(A), side = z * Math.cos(A) - y * Math.sin(A);
      return [y, z, along + Math.sqrt(L * L - side * side), L];
    };
    const since = (c, v, d = 0) => { const x = v.turn / 2 - fires(c) - d; return x - Math.floor(x); };
    const burn = (c, v) => { const x = since(c, v); return v.fire * (x < 0.16 ? Math.exp(-x * 13) : x > 0.985 ? (x - 0.985) / 0.015 : 0); }, puff = (c, v) => { const x = since(c, v, 0.15); return x < 0.3 ? Math.exp(-x * 14) : 0; };

    // cylinders: thin fins round the barrel, larger ones round the head
    const fins = [[FOOT, bore + 0.03], [CASE, bore + 0.03], [CASE + 0.01, 0.29], [CASE + 0.05, 0.29]];
    for (let x = CASE + 0.08; x < DECK - 0.03; x += 0.048) fins.push([x, bore + 0.035], [x, 0.285], [x + 0.017, 0.285], [x + 0.017, bore + 0.035]);
    for (let k = 0; k < 8; k++) { const x = DECK + k * 0.056, R = 0.41 - Math.max(0, k - 4) * 0.028; fins.push([x, 0.275], [x, R], [x + 0.022, R], [x + 0.022, 0.275]); } fins.push([TOP, 0.19], [TOP, 0]);
    const hollow = fins.map(([x]) => [x, x < DECK ? bore + 0.004 : x < DECK + 0.14 ? bore * Math.sqrt(1 - ((x - DECK) / 0.14) ** 2) : 0]);
    const rocker = (m, c, id) => { for (const s of [-1, 1]) { const from = m.n; m.lathe([[TOP - 0.12, 0], [TOP - 0.12, 0.105], [TOP + 0.07, 0.105], [TOP + 0.10, 0.055], [TOP + 0.10, 0]], 0, TAU, 14, id + 0.4).place(M4.mul(stand(c), M4.move(0, 0, s * 0.20)), from); } };
    const pushrods = (m, c, id) => { const A = lean(c), at = (r, s, x) => [x, r * Math.cos(A) - s * Math.sin(A), r * Math.sin(A) + s * Math.cos(A)]; for (const s of [-1, 1]) m.tube([at(CASE - 0.04, s * 0.085, -0.34), at(1.40, s * 0.19, -0.45), at(TOP + 0.02, s * 0.20, -0.11)], 0.032, id + 0.6, 8); };
    const shut = new Mesh(), rods = new Mesh();
    for (const c of N) { if (OPEN[c]) continue; const from = shut.n; shut.lathe(fins, 0, TAU, 28, 0.05 + c * 0.13).place(stand(c), from); rocker(shut, c, 0.05 + c * 0.13); pushrods(rods, c, c * 0.17); }
    add(shut, { fill: 0.17, weight: 0.75, warm: v => v.heat * 0.03 }); add(rods, { fill: 0.24, weight: 0.8 });
    for (const c of N) {
      const gap = OPEN[c];
      if (gap !== undefined) {
        const a0 = gap + HALF, a1 = gap - HALF + TAU, m = new Mesh(); m.lathe(fins, a0, a1, 22, 0.1 + c * 0.07).lathe(hollow, a0, a1, 22, 0.14 + c * 0.07, 0.65).cap(fins, hollow, a0, 0.5).cap(fins, hollow, a1, 0.5).place(stand(c)); rocker(m, c, 0.2); add(m, { fill: 0.19, weight: 0.75 });
        // piston with ring grooves and the fire on top of it
        const P = [[-0.075 * S, 0], [-0.075 * S, bore * 0.92], [-0.012 * S, bore * 0.98], [0.022 * S, bore * 0.98], [0.022 * S, bore * 0.92], [0.030 * S, bore * 0.92], [0.030 * S, bore * 0.98], [0.037 * S, bore * 0.98], [0.037 * S, bore * 0.92], [0.044 * S, bore * 0.92], [0.044 * S, bore * 0.98], [0.052 * S, bore * 0.98], [0.055 * S, 0]];
        add(new Mesh().lathe(P, 0, TAU, 28, 0.35), { fill: 0.34, turn: v => stand(c, joint(c, v.turn)[2]) });
        add(new Mesh().lathe([[0.058 * S, 0], [0.058 * S, bore * 0.95], [0.10 * S, bore * 0.8], [0.115 * S, 0]], 0, TAU, 22, 0.85), { fill: 0.02, weight: 0, warm: v => burn(c, v) * 2.2, show: v => burn(c, v) > 0.06, turn: v => stand(c, joint(c, v.turn)[2]) });
        for (const e of [0, 1]) add(new Mesh().lathe([[0, 0], [0, 0.068], [0.02, 0.035], [0.055, 0.014], [0.38, 0.014]], 0, TAU, 14, 0.6), { // two valves in the open half of the head
          fill: 0.36, weight: 0.8, turn: v => { const x = since(c, v, e ? 0.15 : 0.457); return M4.mul(stand(c, DECK + 0.11 - (x < 0.366 ? Math.sin(x / 0.366 * PI) : 0) * 0.038), M4.move(0, 0.08 * Math.cos(gap) - (e ? 0.085 : -0.085) * Math.sin(gap), 0.08 * Math.sin(gap) + (e ? 0.085 : -0.085) * Math.cos(gap))); },
        });
      }
      const own = c === MASTER, w = own ? 1.4 : 1, L = joint(c, 0)[3];
      add(new Mesh().extrude([[-0.013 * S, -0.021 * S * w], [-0.013 * S, 0.021 * S * w], [0.013 * S, 0.016 * S * w], [0.013 * S, -0.016 * S * w]], 0, L, 0.4 + c * 0.1), {
        fill: own ? 0.34 : 0.27, weight: 0.8, turn: v => { const [y, z, s] = joint(c, v.turn), A = lean(c); return M4.mul(M4.move(0, y, z), M4.mul(M4.rotX(Math.atan2(s * Math.sin(A) - z, s * Math.cos(A) - y)), M4.rotZ(PI / 2))); },
      });
    }
    const hub = new Mesh().lathe([[-0.055, 0.08], [-0.055, 0.215], [0.055, 0.215], [0.055, 0.08]], 0, TAU, 36, 0.3); for (let k = 1; k < 9; k++) { const from = hub.n; hub.lathe([[-0.08, 0], [-0.08, 0.030], [0.08, 0.030], [0.08, 0]], 0, TAU, 12, 0.7).place(M4.move(0, knuckle * Math.cos(k / 9 * TAU), knuckle * Math.sin(k / 9 * TAU)), from); }
    add(hub, { fill: 0.30, turn: v => { const f = pin(v.turn); return M4.mul(M4.move(0, thr * Math.cos(f), thr * Math.sin(f)), M4.rotX(master(v.turn))); } });
    // crankshaft with one throw and two heavy counterweights
    const cs = new Mesh().lathe([[-1.28, 0], [-1.28, 0.09], [-0.18, 0.09], [-0.18, 0]], 0, TAU, 22, 0.3).lathe([[0.18, 0.09], [1.3, 0.09]], 0, TAU, 22, 0.3); { const from = cs.n; cs.lathe([[-0.13, 0], [-0.13, 0.076], [0.13, 0.076], [0.13, 0]], 0, TAU, 18, 0.5).place(M4.move(0, thr, 0), from); }
    cs.extrude([[thr + 0.09, -0.06], [thr + 0.09, 0.06], [0, 0.10], [-0.10, 0.05], [-0.10, -0.05], [0, -0.10]], -0.175, -0.125, 0.7); { const w = [[thr + 0.09, -0.07], [thr + 0.09, 0.07], [0, 0.13]]; for (let k = 0; k <= 8; k++) { const a = PI * (0.60 + 0.80 * k / 8); w.push([0.43 * Math.cos(a), 0.43 * Math.sin(a)]); } w.push([0, -0.13]); cs.extrude(w, 0.115, 0.185, 0.7); } // a slim arm in front, so that the rods stay in sight
    add(cs, { fill: 0.27, turn: v => M4.rotX(-v.turn * TAU) });

    // crankcase: its rear half whole, the front half and the nose only on the far side
    const wall = (outer, a0, a1, o, id, t = 0.035) => { const inner = outer.map(([x, r]) => [x, r - t]); return add(new Mesh().lathe(outer, a0, a1, 80, id).lathe(inner, a0, a1, 80, id + 0.05, 0.6).cap(outer, inner, a0, id + 0.3).cap(outer, inner, a1, id + 0.3), o); }, W0 = 2.12, W1 = TAU - 0.72; // solid part
    add(new Mesh().lathe([[0.24, CASE - 0.035], [0.24, CASE], [0.44, CASE], [0.52, 0.72], [0.62, 0.72]], 0, TAU, 80, 0.2).lathe([[0.24, 0.13], [0.24, CASE - 0.03]], 0, TAU, 60, 0.7, 0.6), { fill: 0.14 });
    wall([[-1.86, 0.18], [-1.82, 0.26], [-1.62, 0.30], [-1.40, 0.46], [-1.16, 0.60], [-0.80, 0.65], [-0.3, CASE], [0.24, CASE]], W0, W1, { fill: 0.15 }, 0.6);
    // planet gears in the nose: nine turns of the propeller for sixteen of the crankshaft
    add(new Mesh().lathe([[-1.26, 0.09], [-1.26, 0.44], [-0.94, 0.44], [-0.94, 0.40], [-1.20, 0.40]], 0, TAU, 44, 0.2).blades({ x: -1.00, r0: 0.40, r1: 0.455, n: 46, c0: 0.12, c1: 0.12, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.4 }), { fill: 0.20, weight: 0.6, turn: v => M4.rotX(-v.turn * TAU) });
    for (let k = 0; k < 6; k++) add(new Mesh().lathe([[-0.07, 0.03], [-0.07, 0.10], [0.07, 0.10], [0.07, 0.03]], 0, TAU, 20, 0.3).blades({ x: 0, r0: 0.095, r1: 0.125, n: 14, c0: 0.13, c1: 0.13, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.5 }), { fill: 0.27, weight: 0.6, turn: v => M4.mul(M4.rotX(-v.prop + k / 6 * TAU), M4.mul(M4.move(-1.38, 0.28, 0), M4.rotX(-v.prop * 2.2))) });
    const harness = new Mesh(), ring = []; for (let k = 0; k <= 60; k++) ring.push(spot(-0.66, 0.84, W0 + (W1 - W0) * k / 60)); harness.tube(ring, 0.045, 0.2, 10);
    for (const c of N) if (!OPEN[c]) { const A = lean(c) + 0.16; harness.tube([spot(-0.65, 0.84, A), spot(-0.58, 1.10, A), spot(-0.30, 1.30, A - 0.04)], 0.018, 0.5, 6); } add(harness, { fill: 0.26, weight: 0.8 });

    // blower behind the cylinders, nine pipes carry the mixture out to them
    wall([[0.62, 0.72], [0.74, 0.84], [0.98, 0.84], [1.12, 0.66], [1.28, 0.54], [1.62, 0.52], [1.70, 0.44]], W0, W1, { fill: 0.16 }, 0.45, 0.04);
    add(new Mesh().lathe([[1.18, 0.09], [1.06, 0.13], [0.92, 0.38], [0.88, 0.55], [0.85, 0.55], [0.85, 0.09]], 0, TAU, 48, 0.3).blades({ x: 1.00, r0: 0.12, r1: 0.53, n: 13, c0: 0.30, c1: 0.07, t0: 0.6, t1: 0, camber: 0.05, nu: 3, nv: 6, id: 0.5 }), { fill: 0.25, weight: 0.6, turn: v => M4.rotX(-v.blow) });
    const inlet = new Mesh(); for (const c of N) { const a = lean(c) - 0.17; inlet.tube([spot(0.86, 0.80, a), spot(0.86, 1.08, a), spot(0.66, 1.30, a), spot(0.28, 1.36, a + 0.05)], 0.078, c * 0.13, 10); } add(inlet, { fill: 0.17, weight: 0.7 });

    // Inertia starter at the very back: can, electric motor, and the flywheel that is wound up before anything else turns.
    // The sound code reports its speed as a negative pitch of the propeller, which stands at zero until the engine runs.
    wall([[1.72, 0.20], [1.76, 0.42], [2.30, 0.42], [2.36, 0.30], [2.40, 0.25], [2.86, 0.25], [2.92, 0.12]], W0, W1, { fill: 0.18 }, 0.25, 0.03);
    let angle = 0, clock = 0; const flying = v => { const now = performance.now(), dt = Math.min(0.05, (now - clock) / 1000); clock = now; angle += dt * 13 * clamp(-v.pitch, 0, 1); return M4.mul(M4.move(2.03, 0, 0), M4.rotX(-angle)); };
    const wheel = new Mesh().lathe([[-0.17, 0.05], [-0.17, 0.36], [0.17, 0.36], [0.17, 0.30], [-0.10, 0.30], [-0.10, 0.10], [0.17, 0.10], [0.17, 0.05]], 0, TAU, 44, 0.3); for (let k = 0; k < 5; k++) { const from = wheel.n; wheel.lathe([[-0.185, 0], [-0.185, 0.055], [-0.16, 0.055]], 0, TAU, 16, 0.75).place(M4.move(0, 0.20 * Math.cos(k / 5 * TAU), 0.20 * Math.sin(k / 5 * TAU)), from); } for (let k = 0; k < 10; k++) { const from = wheel.n; wheel.extrude([[0.358, -0.022], [0.358, 0.022], [0.378, 0.018], [0.378, -0.018]], -0.15, 0.15, 0.8).place(M4.rotX(k / 10 * TAU), from); }
    add(wheel, { fill: 0.36, turn: flying }); add(new Mesh().lathe([[1.60, 0.045], [2.86, 0.045]], 0, TAU, 14, 0.6).lathe([[2.42, 0], [2.42, 0.17], [2.82, 0.17], [2.82, 0]], 0, TAU, 24, 0.5), { fill: 0.27 });

    // exhaust: nine short pipes into one ring, and from its lowest point a thick pipe back to the turbine
    const RING = 1.52, RX = 0.98, TX = 3.55, TY = -1.18, flow = v => Math.max(...N.map(c => puff(c, v)));
    const collect = new Mesh(); for (const c of N) { const a = lean(c) + 0.19; collect.tube([spot(0.24, 1.42, a), spot(0.42, 1.52, a), spot(0.70, 1.58, a + 0.02), spot(RX, RING, a + 0.05)], 0.082, 0.1 + c * 0.17, 10); } const loop = []; for (let k = 0; k <= 72; k++) loop.push(spot(RX, RING, k / 72 * TAU)); collect.tube(loop, 0.115, 0.7, 14);
    add(collect, { fill: 0.23, weight: 0.9, warm: v => 0.13 * v.heat + 0.16 * v.fire * flow(v) });
    add(new Mesh().tube([[RX - 0.02, -RING, 0], [RX + 0.30, -RING - 0.10, 0], [RX + 0.75, -RING - 0.12, 0], [TX - 0.95, -RING - 0.05, 0], [TX - 0.62, -RING + 0.02, 0.10], [TX - 0.35, -RING + 0.02, 0.30]], 0.150, 0.35, 16, 0.165), { fill: 0.22, weight: 0.9, warm: v => 0.16 * v.heat + 0.10 * v.fire * flow(v) });
    // Turbocharger, upright: the hot wheel lies at the bottom in the open air, on the same short shaft above it the compressor.
    const erect = M4.mul(M4.move(TX, TY, 0), M4.rotZ(-PI / 2)), T0 = 2.35, T1 = TAU + 0.25, turbo = (outer, o, id, t = 0.03) => { const inner = outer.map(([x, r]) => [x, r - t]), m = new Mesh().lathe(outer, T0, T1, 64, id).lathe(inner, T0, T1, 64, id + 0.05, 0.6).cap(outer, inner, T0, id + 0.3).cap(outer, inner, T1, id + 0.3); m.place(erect); return add(m, o); }; // local x points down
    turbo([[0.12, 0.30], [0.16, 0.60], [0.24, 0.66], [0.46, 0.66], [0.52, 0.60]], { fill: 0.19, warm: v => 0.18 * v.heat }, 0.2); // nozzle box
    turbo([[-0.62, 0.30], [-0.60, 0.44], [-0.50, 0.64], [-0.34, 0.74], [-0.20, 0.66], [-0.14, 0.42]], { fill: 0.17 }, 0.5); // compressor case
    const spinning = v => M4.mul(erect, M4.rotX(v.blow * 1.7));
    add(new Mesh().lathe([[0.56, 0], [0.56, 0.10], [0.58, 0.40], [0.68, 0.40], [0.70, 0.12], [0.70, 0]], 0, TAU, 48, 0.3).lathe([[-0.45, 0.05], [0.56, 0.05]], 0, TAU, 14, 0.6), { fill: 0.24, turn: spinning, warm: v => 0.30 * v.heat * (0.4 + 0.6 * v.n1) });
    add(new Mesh().blades({ x: 0.63, r0: 0.40, r1: 0.60, n: 40, c0: 0.13, c1: 0.11, t0: 0.5, t1: 0.7, camber: 0.25, nu: 2, nv: 2, id: 0.2 }), { fill: 0.24, weight: 0.6, turn: spinning, warm: v => 0.42 * v.heat * (0.4 + 0.6 * v.n1) });
    add(new Mesh().lathe([[-0.22, 0.06], [-0.25, 0.60], [-0.28, 0.60], [-0.32, 0.30], [-0.50, 0.12], [-0.50, 0.06]], 0, TAU, 44, 0.3).blades({ x: -0.36, r0: 0.12, r1: 0.58, n: 16, c0: 0.26, c1: 0.06, t0: 0, t1: 0, camber: 0, nu: 2, nv: 4, id: 0.5 }), { fill: 0.25, weight: 0.6, turn: spinning });
    // its fresh air goes forward to the carburettor on top of the blower
    add(new Mesh().tube([[TX - 0.45, TY + 0.36, -0.52], [TX - 1.0, TY + 0.55, -0.72], [2.20, -0.10, -0.74], [1.90, 0.45, -0.55], [1.62, 0.72, -0.24], [1.46, 0.70, 0]], 0.17, 0.4, 16), { fill: 0.17 });
    add(new Mesh().extrude([[0.50, -0.24], [0.50, 0.24], [0.92, 0.24], [0.92, -0.24]], 1.22, 1.68, 0.15), { fill: 0.20 });
    add(new Mesh().tube([0, 1, 2, 3, 4, 5].map(q => [TX + 0.42 + q * 0.13, TY - 0.76 - q * 0.05, 0]), 0.13, 0.9, 12, 0.006), { fill: 0, weight: 0, warm: v => flow(v) * (0.30 + v.flame * 2.4) * v.fire, show: v => v.fire * v.flame * flow(v) > 0.12 });

    // the far half of the round cowling with its flaps
    const cowl = [[-1.22, 1.60]]; for (let k = 0; k <= 14; k++) { const a = k / 14 * PI / 2; cowl.push([-1.32 + 1.3 * (1 - Math.cos(a)), 1.67 + 0.33 * Math.sin(a)]); } cowl.push([0.98, 1.98]); wall(cowl, 3.62, TAU - 0.62, { fill: 0.10, weight: 0.8 }, 0.33, 0.03);
    const flaps = new Mesh(); for (let k = 0; k < 9; k++) { const a = 3.62 + k * 0.226; flaps.lathe([[1.02, 1.98], [1.44, 2.10]], a, a + 0.205, 6, 0.1 + k % 4 * 0.2); } add(flaps, { fill: 0.13, weight: 0.8 });

    // propeller: bare hub with the oil dome in front of it, three broad blades
    const px = -2.22, spin = v => M4.rotX(-v.prop - PI / 6); // at rest no blade hides the cylinders
    add(new Mesh().lathe([[px, 0.10], [-1.30, 0.10]], 0, TAU, 20, 0.2), { fill: 0.26, turn: spin });
    const boss = new Mesh().lathe([[px - 0.66, 0], [px - 0.63, 0.10], [px - 0.54, 0.165], [px - 0.42, 0.185], [px - 0.24, 0.19], [px - 0.24, 0.23], [px - 0.16, 0.26], [px + 0.16, 0.26], [px + 0.22, 0.16]], 0, TAU, 40, 0.3); for (let k = 0; k < 3; k++) { const from = boss.n; boss.lathe([[0.10, 0.155], [0.40, 0.155], [0.42, 0.125], [0.66, 0.11]], 0, TAU, 20, 0.6).place(M4.mul(M4.move(px, 0, 0), M4.mul(M4.rotX((k + 0.5) / 3 * TAU), M4.rotZ(PI / 2))), from); } add(boss, { fill: 0.24, turn: spin });
    for (const q of [0, 1]) add(new Mesh().blades({ x: px, r0: 0.56, r1: 1.765 * S, n: 3, c0: 0.2, c1: [0.84, 0.10, 0.94, 0.66], t0: q ? 0.35 : 0.62, t1: q ? 0.95 : 1.28, camber: 0.05, nu: 6, nv: 18, id: 0.2, tip: 1.5 }), { fill: 0.20, turn: spin, blur: 1, show: v => (v.pitch > 0.5) === !!q });

    return {
      parts, piston: true, ratio: 0.5625, blades: 3, ports: [[TX, TY - 0.8, 0, -1, 0], [TX + 0.2, TY - 0.8, 0.2, -1, 0.3], [TX, TY - 0.8, -0.2, -1, -0.3]], disc: [px, 0, 1.765 * S], cam: { c: [0.70, -0.10, 0], D: 12.0, yaw: -0.70, pit: 0.18, w: 7.3, h: 4.7 },
      air: [ // charge air: down into the compressor, forward, out through the nine pipes. y offset as fifth value
        { share: 0.30, p: [[5.0, 0.05, 0.35, 0, -0.35], [TX, 0.05, 0.40, 0, TY + 0.75], [2.4, 0.10, 0.60, 0.05, 0.1], [1.45, 0.08, 0.34, 0.1, 0.2], [1.05, 0.14, 0.42, 0.15, 0], [0.86, 0.68, 0.84, 0.2, 0], [0.66, 1.22, 1.34, 0.2, 0], [0.2, 1.30, 1.40, 0.2, 0]] },
        { share: 0.70, wash: 1, p: [[px - 1.9, 0.5, 4.3, 0, 0], [px, 0.6, 4.2, 0, 0], [px + 1.6, 0.8, 4.0, 0, 0], [px + 3.6, 0.95, 3.9, 0.05, 0], [px + 6.4, 1.3, 3.8, 0, 0]] }],
    };
  };
})();
