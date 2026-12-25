// F4U-1A Corsair: switches and start for the page, and the Double Wasp as a cutaway drawing.
(() => {
  'use strict';
  const { pc, FLY } = PlaneKit;

  const shots = s => s.engines[0], near10 = v => Math.round(v / 10) * 10, pumped = s => Math.min(4, Math.round(s.prime + 0.2)), turned = s => shots(s).running || s.shot < 1.6 || shots(s).rpm > 60;
  Planes.corsair = {
    name: 'Vought F4U-1A Corsair', engine: 'Pratt & Whitney R-2800-8W, 18 cylinders in two stars, 46 litres', fact: 'About 2,000 horsepower and a propeller 4 m across. The wings are bent so that it clears the ground.',
    count: 1, sides: [''], pick: 0, auto: 'Start the Double Wasp', view: 'beside', quit: ['booster', 'water'], warmSet: { fuel: 1, booster: 1, magL: 1, magR: 1 },
    views: [['beside', 'Beside the exhausts', [2.2, -5.9]], ['front', 'In front', [5.9, -1.9]], ['cockpit', 'Cockpit', [-1.05, 0]]],
    groups: [
      { title: 'Fuel', items: [{ c: 'fuel', kind: 'guard', label: 'Fuel' }, { c: 'booster', kind: 'toggle', label: 'Booster pump', tip: 'Electric pump. Pushes the petrol forward until the engine drives its own pump.' }, { c: 'prime', kind: 'push', label: 'Primer', tip: 'Sprays raw petrol into the cold cylinders. Needs the booster pump.' }] },
      { title: 'Ignition', items: [{ c: 'magL', kind: 'toggle', label: 'Magneto L', tip: 'Two spark plugs in every cylinder, on two circuits. Switch one off while it runs: it drops a little.' }, { c: 'magR', kind: 'toggle', label: 'Magneto R' }] },
      { title: 'Start', items: [{ c: 'starter', kind: 'push', label: 'Cartridge', tip: 'Fires a blank cartridge. Its gas kicks the engine round. One shot, one attempt.' }] },
      { title: 'Engine', items: [{ c: 'cowl', kind: 'toggle', label: 'Cowl flaps', on: 1, tip: 'Open: cooling air gets out behind the cylinders. Shut them on the ground and the cylinder heads get hotter.' }, { c: 'water', kind: 'toggle', label: 'Water', tip: 'Water and alcohol for the cylinders. Works only at full throttle.' }] },
      { title: 'Aircraft', items: [{ c: 'fold', kind: 'toggle', label: 'Fold wings', tip: 'Hydraulic, to save room on the ship. They spread by themselves when you open the throttle.' }, { c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'Open or shut. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'rpm', label: 'Propeller', at: 1, marks: [[0, '1200'], [1, '2700']] }], marks: [[0, 'Idle'], [1, 'Full']], side: [],
    steps: [
      { do: 'Fuel on', de: ['Leg *Fuel* um.', 'Damit machst du die Leitung vom Tank zum Motor auf, wie den Hahn am Gartenschlauch.'], c: ['fuel'], done: (s, u) => u.fuel, ask: 'Turn the fuel on.' },
      { do: 'Booster pump on', de: ['Schalte *Booster pump* ein.', 'Eine kleine elektrische Pumpe drückt das Benzin nach vorn. Später macht das der Motor selbst, aber der steht ja noch. Hör hin, sie summt leise.'], c: ['booster'], done: (s, u) => u.booster || s.engines[0].running, ask: 'Switch on the booster pump. It pushes the petrol forward.' },
      { do: 'Primer: 4 times', de: ['Drück viermal auf *Primer*.', 'Bei jedem Druck zischt ein Schuss Benzin direkt in die Zylinder. Kaltes Benzin brennt schlecht, darum gibt es vorher etwas extra, wie Anzünder auf die Grillkohle.'], c: ['prime'], now: s => pumped(s) + ' of 4', done: (s, u) => { u.primed = s.prime > 3.4 || (u.primed && s.prime > 1); return s.engines[0].running || u.primed; }, ask: s => `Press the primer four times: ${pumped(s)} of 4.` },
      { do: 'Magnetos L and R on', de: ['Schalte *Magneto L* und *Magneto R* ein.', 'Sie machen die Funken für 36 Zündkerzen, zwei in jedem Zylinder. Das geht wie beim Dynamo am Fahrrad: Strom gibt es nur, wenn sich etwas dreht.'], c: ['magL', 'magR'], done: (s, u) => (u.magL && u.magR) || s.engines[0].running, ask: 'Switch on both magnetos. Now the spark plugs are live.' },
      { do: 'Fire the cartridge', de: ['Drück *Cartridge*. Achtung, laut.', 'Das ist das Besondere an der Corsair: Sie wird mit einem Schuss gestartet. Eine Platzpatrone, fast wie aus einer Schrotflinte, macht heißes Gas, und das reißt den Motor herum. So wie du beim Rasenmäher einmal kräftig an der Schnur ziehst.'], c: ['starter'], done: turned, ask: 'Fire the cartridge.' },
      { do: 'Wait until it catches', de: ['Nichts drücken, nur zuhören.', 'Eine Patrone reicht nur für ein paar Umdrehungen. In dieser Zeit muss es zünden: erst hustet ein Zylinder, dann noch einer, bis alle 18 mitmachen. Bleibt er stehen, drück noch ein paarmal *Primer* und nimm die nächste Patrone.'], ready: () => false, now: s => near10(shots(s).rpm) + ' rpm', bar: s => shots(s).rpm / 650, busy: s => shots(s).running ? 'It has caught. Listen to it settle.' : s.shot < 1.6 ? 'The gas kicks the propeller round.' : 'The cartridge is spent. Now one cylinder after the other has to catch.', done: (s, u) => { u.since = s.engines[0].running ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 5; } }, // a moment to read and listen
    ],
    then: [
      { do: 'Open the throttle', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Das ist der Gashebel. Immer drei Zylinder teilen sich ein dickes Auspuffrohr, sechs Rohre hängen unter dem Bauch. Darum wummert er so tief und klingt nie ganz gleichmäßig.'], main: 1, done: s => s.engines[0].rpm > 2200 },
      { do: 'Water at full throttle', de: ['Lass den Hebel ganz oben und schalte *Water* ein.', 'Jetzt kommt Wasser mit Alkohol in die Zylinder. Das kühlt sie von innen, wie Schwitzen beim Sport. Dann verträgt der Motor noch mehr Druck und gibt rund 250 PS dazu. Im echten Flugzeug reicht das Wasser nur für ein paar Minuten.'], main: 1, c: ['water'], done: s => s.engines[0].water > 0.5 },
      { do: 'Take-off or Fly-by', de: FLY, act: 1 },
      { do: 'Shut down: throttle back, fuel off', de: ['Hebel ganz nach unten, dann *Fuel* aus. Oder einfach *Shut down* drücken.', 'Ohne Benzin verhungert der Motor. Der schwere Propeller schiebt ihn noch ein paar Umdrehungen weiter, dann steht alles.'], main: 1, c: ['fuel'], end: 1 },
    ],
    idle: 'The Double Wasp idles. Open the throttle with the mouse or the arrow keys.',
    hear: s => {
      const e = s.engines[0];
      if (s.shot < 0.5 && !e.running) return 'The bang is the cartridge. Its hot gas drives a piston, and that turns the engine.';
      if (s.shot < 2 && !e.running) return 'The hiss is gas rushing through the starter. Then the rest of it is let out.';
      if (!e.running) return e.rpm > 20 ? 'Single cylinders cough. White smoke comes from the cartridge and from petrol that has not burnt.' : s.folding ? 'Hydraulic cylinders swing the outer wings.' : s.booster && s.pump ? 'A soft hum: the electric booster pump.' : 'Cold and quiet.';
      if (s.folding) return 'Hydraulic cylinders swing the outer wings. The clunk is the lock.';
      if (e.rpm < 1100) return 'The lope: three cylinders share each exhaust pipe and fire at uneven distances. The gusts are the blades coming past.';
      if (e.flame > 0.4 && e.inches < 20) return 'Throttle shut: left-over mixture pops in the hot exhaust pipes.';
      if (e.water > 0.5) return 'Water injection: more pressure in every cylinder, a harder beat.';
      if (e.rpm > 2400) return 'Two beats on top of each other: 400 bangs a second from the exhausts, and 67 strokes of the propeller blades, whose tips run at 1,030 km/h.';
      return 'Every bang is worked out from a cylinder that breathes, burns and blows. No recording.';
    },
    dials: [['RPM', 'rpm', 3000, '', 2700], ['Manifold', 'inches', 70, ' inHg'], ['Heads', 'heads', 280, ' °C']],
    // seen from above: round nose, straight inner wings up to the fold, long body, the cockpit far back
    body: [[4.0, 0], [3.95, 0.14], [3.6, 0.17], [3.45, 0.42], [3.3, 0.6], [3.0, 0.69], [1.95, 0.70], [1.75, 0.62], [1.3, 0.62], [1.22, 0.75], [1.16, 2.2], [-1.35, 2.2], [-1.5, 0.75], [-1.55, 0.56], [-3.0, 0.42], [-4.35, 0.24], [-4.5, 0.5], [-4.75, 2.1], [-4.95, 2.45], [-5.3, 2.52], [-5.55, 2.3], [-5.72, 0.6], [-5.75, 0.14], [-6.1, 0.06], [-6.15, 0]],
    wing: { pivot: [0, 2.2], pts: [[1.18, 2.14], [1.12, 2.7], [0.88, 4.6], [0.66, 5.6], [0.42, 6.05], [0.08, 6.24], [-0.25, 6.2], [-0.52, 5.95], [-0.72, 5.4], [-1.05, 4.0], [-1.36, 2.6], [-1.38, 2.14]], from: 0, to: 0 },
    pods: [{ x: 3.1, y: 0, w: 1.12, l: 1.35 }], prop: [3.72, 2.03], box: [7.2, -8.0, 7.0], tail: null,
    pass: [590, 30, 170, 700], // fly-by: km/h, metres, slowest, fastest
    fly: 'Low and fast, 590 km/h, 30 m above your head. The whistle comes from the air slots in the wing roots.', speed: 0.92,
    away: { runway: [150, 22], reach: 560, size: 5.2, turn: 0.30 }, preset: [['mags', 1]],
  };

  // --- Pratt & Whitney R-2800 Double Wasp: two stars of nine cylinders, front row partly sliced open ---
  Models.corsair = () => {
    const { PI, TAU, M4, Mesh } = Geo, { parts, add } = ModelKit.kit(), S = 2.45; // drawing units per metre
    const bore = 0.073 * S, thr = 0.0762 * S, rod = 0.30 * S, knuckle = 0.062 * S, ROW = [0.42, -0.52], CASE = 0.66; // ROW: rear, front
    const DECK = 1.085, TOP = 1.52, FOOT = 0.50; // ends of a cylinder, measured from the crankshaft
    const N = Array.from({ length: 18 }, (_, k) => k + 1), front = c => (c % 2 ? 0 : 1), lean = c => -(c - 1) / 18 * TAU; // cylinder 1 on top, counted clockwise for the pilot, who looks to the left here
    const ORDER = [1, 12, 5, 16, 9, 2, 13, 6, 17, 10, 3, 14, 7, 18, 11, 4, 15, 8], fires = c => ORDER.indexOf(c) / 18; // part of the two turns
    const OPEN = { 2: 0.85, 18: 0.78, 16: 0.35, 14: -0.40 }, HALF = 1.45; // cylinder: middle of the opening, 0 = to the front
    const stand = (c, s = 0) => M4.mul(M4.move(ROW[front(c)], 0, 0), M4.mul(M4.rotX(lean(c)), M4.mul(M4.rotZ(PI / 2), M4.move(s, 0, 0)))); // lathe axis -> cylinder axis

    // one crank pin per row, half a turn apart. The first rod is the master, the other eight hang on its big end.
    const MASTER = [17, 18], pin = (r, turn) => -turn * TAU + (r ? PI : 0);
    const master = (r, turn) => { const A = lean(MASTER[r]), d = pin(r, turn) - A; return A - Math.asin(thr * Math.sin(d) / rod); };
    const joint = (c, turn) => { // where a rod starts (y, z), and how far out its piston stands
      const r = front(c), f = pin(r, turn), A = lean(c), own = c === MASTER[r], a = master(r, turn) + A - lean(MASTER[r]), k = own ? 0 : knuckle, L = rod - k, y = thr * Math.cos(f) + k * Math.cos(a), z = thr * Math.sin(f) + k * Math.sin(a), along = y * Math.cos(A) + z * Math.sin(A), side = z * Math.cos(A) - y * Math.sin(A);
      return [y, z, along + Math.sqrt(L * L - side * side), L];
    };
    const since = (c, v, d = 0) => { const x = v.turn / 2 - fires(c) - d; return x - Math.floor(x); };
    const burn = (c, v) => { const x = since(c, v); return v.fire * (x < 0.16 ? Math.exp(-x * 13) : x > 0.985 ? (x - 0.985) / 0.015 : 0); }, puff = (c, v) => { const x = since(c, v, 0.15); return x < 0.3 ? Math.exp(-x * 14) : 0; };

    // cylinders: a foot in the crankcase, thin fins round the barrel, larger ones round the head
    const fins = []; fins.push([FOOT, bore + 0.03], [CASE, bore + 0.03], [CASE + 0.01, 0.27], [CASE + 0.05, 0.27]);
    for (let x = CASE + 0.075; x < DECK - 0.03; x += 0.046) fins.push([x, bore + 0.035], [x, 0.255], [x + 0.016, 0.255], [x + 0.016, bore + 0.035]);
    for (let k = 0; k < 8; k++) { const x = DECK + k * 0.05, R = 0.345 - Math.max(0, k - 4) * 0.022; fins.push([x, 0.245], [x, R], [x + 0.02, R], [x + 0.02, 0.245]); } fins.push([TOP, 0.17], [TOP, 0]);
    const hollow = fins.map(([x]) => [x, x < DECK ? bore + 0.004 : x < DECK + 0.13 ? bore * Math.sqrt(1 - ((x - DECK) / 0.13) ** 2) : 0]);
    const rocker = (m, c, id) => { for (const s of [-1, 1]) { const from = m.n; m.lathe([[TOP - 0.10, 0], [TOP - 0.10, 0.095], [TOP + 0.07, 0.095], [TOP + 0.10, 0.05], [TOP + 0.10, 0]], 0, TAU, 14, id + 0.4).place(M4.mul(stand(c), M4.move(0, 0, s * 0.175)), from); } };
    // thin tubes with the push rods inside: in front of the front row, behind the rear row
    const pushrods = (m, c, id) => { const A = lean(c), f = front(c) ? -1 : 1, X = x => ROW[front(c)] + f * x, at = (r, s, x) => [x, r * Math.cos(A) - s * Math.sin(A), r * Math.sin(A) + s * Math.cos(A)]; for (const s of [-1, 1]) m.tube([at(CASE - 0.04, s * 0.075, X(0.32)), at(1.28, s * 0.165, X(0.385)), at(TOP + 0.02, s * 0.175, X(0.10))], 0.030, id + 0.6, 8); };
    const shut = new Mesh(), rods = new Mesh();
    for (const c of N) { if (OPEN[c]) continue; const from = shut.n; shut.lathe(fins, 0, TAU, 26, 0.05 + c * 0.13).place(stand(c), from); rocker(shut, c, 0.05 + c * 0.13); pushrods(rods, c, c * 0.17); }
    add(shut, { fill: 0.17, weight: 0.75, warm: v => v.heat * 0.03 }); add(rods, { fill: 0.24, weight: 0.8 });
    for (const c of N) {
      const r = front(c), gap = OPEN[c];
      if (gap !== undefined) {
        const a0 = gap + HALF, a1 = gap - HALF + TAU, m = new Mesh(); m.lathe(fins, a0, a1, 22, 0.1 + c * 0.07).lathe(hollow, a0, a1, 22, 0.14 + c * 0.07, 0.65).cap(fins, hollow, a0, 0.5).cap(fins, hollow, a1, 0.5).place(stand(c)); rocker(m, c, 0.2); add(m, { fill: 0.19, weight: 0.75 });
        // piston with ring grooves, 5 cm of it above the pin, and the fire on top of it
        const P = [[-0.07 * S, 0], [-0.07 * S, bore * 0.92], [-0.01 * S, bore * 0.98], [0.024 * S, bore * 0.98], [0.024 * S, bore * 0.92], [0.031 * S, bore * 0.92], [0.031 * S, bore * 0.98], [0.038 * S, bore * 0.98], [0.038 * S, bore * 0.92], [0.044 * S, bore * 0.92], [0.044 * S, bore * 0.98], [0.05 * S, bore * 0.98], [0.053 * S, 0]];
        add(new Mesh().lathe(P, 0, TAU, 26, 0.35), { fill: 0.34, turn: v => stand(c, joint(c, v.turn)[2]) });
        add(new Mesh().lathe([[0.056 * S, 0], [0.056 * S, bore * 0.95], [0.10 * S, bore * 0.8], [0.115 * S, 0]], 0, TAU, 22, 0.85), { fill: 0.02, weight: 0, warm: v => burn(c, v) * 2.2, show: v => burn(c, v) > 0.06, turn: v => stand(c, joint(c, v.turn)[2]) });
        for (const e of [0, 1]) add(new Mesh().lathe([[0, 0], [0, 0.060], [0.018, 0.032], [0.05, 0.013], [0.34, 0.013]], 0, TAU, 14, 0.6), { // two valves in the open half of the head
          fill: 0.36, weight: 0.8, turn: v => { const x = since(c, v, e ? 0.15 : 0.457); return M4.mul(stand(c, DECK + 0.10 - (x < 0.366 ? Math.sin(x / 0.366 * PI) : 0) * 0.035), M4.move(0, 0.07 * Math.cos(gap) - (e ? 0.075 : -0.075) * Math.sin(gap), 0.07 * Math.sin(gap) + (e ? 0.075 : -0.075) * Math.cos(gap))); },
        });
      }
      const own = c === MASTER[r], w = own ? 1.35 : 1, L = joint(c, 0)[3];
      add(new Mesh().extrude([[-0.012 * S, -0.020 * S * w], [-0.012 * S, 0.020 * S * w], [0.012 * S, 0.015 * S * w], [0.012 * S, -0.015 * S * w]], 0, L, 0.4 + c * 0.1), {
        fill: own ? 0.34 : 0.27, weight: 0.8, turn: v => { const [y, z, s] = joint(c, v.turn), A = lean(c), y1 = s * Math.cos(A), z1 = s * Math.sin(A); return M4.mul(M4.move(ROW[r], y, z), M4.mul(M4.rotX(Math.atan2(z1 - z, y1 - y)), M4.rotZ(PI / 2))); },
      });
    }
    // big end of each master rod with its eight knuckle pins
    for (const r of [0, 1]) {
      const hub = new Mesh().lathe([[-0.05, 0.075], [-0.05, 0.205], [0.05, 0.205], [0.05, 0.075]], 0, TAU, 36, 0.3); for (let k = 1; k < 9; k++) { const from = hub.n; hub.lathe([[-0.075, 0], [-0.075, 0.028], [0.075, 0.028], [0.075, 0]], 0, TAU, 12, 0.7).place(M4.move(0, knuckle * Math.cos(k / 9 * TAU), knuckle * Math.sin(k / 9 * TAU)), from); }
      add(hub, { fill: 0.30, turn: v => { const f = pin(r, v.turn); return M4.mul(M4.move(ROW[r], thr * Math.cos(f), thr * Math.sin(f)), M4.rotX(master(r, v.turn))); } });
    }
    // crankshaft with two throws and heavy counterweights
    const cs = new Mesh().lathe([[-1.75, 0], [-1.75, 0.085], [ROW[1] - 0.17, 0.085], [ROW[1] - 0.17, 0]], 0, TAU, 22, 0.3).lathe([[ROW[1] + 0.17, 0], [ROW[1] + 0.17, 0.12], [ROW[0] - 0.17, 0.12], [ROW[0] - 0.17, 0]], 0, TAU, 22, 0.35).lathe([[ROW[0] + 0.17, 0.085], [1.5, 0.085]], 0, TAU, 22, 0.3);
    for (const r of [0, 1]) { const from = cs.n; cs.lathe([[-0.12, 0], [-0.12, 0.072], [0.12, 0.072], [0.12, 0]], 0, TAU, 18, 0.5).place(M4.move(ROW[r], thr, 0), from); for (const s of [-1, 1]) { const w = []; if (r && s < 0) { cs.extrude([[thr + 0.09, -0.06], [thr + 0.09, 0.06], [0, 0.10], [-0.10, 0.05], [-0.10, -0.05], [0, -0.10]], ROW[r] - 0.165, ROW[r] - 0.115, 0.7); continue; } /* a slim arm in front, so that the rods stay in sight */ w.push([thr + 0.09, -0.07], [thr + 0.09, 0.07], [0, 0.13]); for (let k = 0; k <= 8; k++) { const a = PI * (0.62 + 0.76 * k / 8); w.push([0.40 * Math.cos(a), 0.40 * Math.sin(a)]); } w.push([0, -0.13]); cs.extrude(w, ROW[r] + s * 0.145 - 0.032, ROW[r] + s * 0.145 + 0.032, 0.7); } if (r) cs.place(M4.rotX(PI), from); }
    add(cs, { fill: 0.27, turn: v => M4.rotX(-v.turn * TAU) });

    // crankcase: whole from the plane of the front row backwards, its front half and the nose only on the far side
    const wall = (outer, a0, a1, o, id, t = 0.035) => { const inner = outer.map(([x, r]) => [x, r - t]); return add(new Mesh().lathe(outer, a0, a1, 80, id).lathe(inner, a0, a1, 80, id + 0.05, 0.6).cap(outer, inner, a0, id + 0.3).cap(outer, inner, a1, id + 0.3), o); };
    const W0 = 2.12, W1 = TAU - 0.72; // solid part
    add(new Mesh().lathe([[ROW[1], CASE - 0.035], [ROW[1], CASE], [0.86, CASE], [0.95, 0.72], [1.06, 0.72]], 0, TAU, 80, 0.2).lathe([[ROW[1], CASE - 0.035], [0.86, CASE - 0.035]], 0, TAU, 80, 0.24, 0.6).lathe([[-0.05, 0.13], [-0.05, CASE - 0.03]], 0, TAU, 60, 0.7, 0.6), { fill: 0.14 });
    const nose = [[-2.42, 0.17], [-2.38, 0.24], [-2.16, 0.27], [-1.92, 0.40], [-1.66, 0.56], [-1.30, 0.62], [-1.16, 0.66], [ROW[1], CASE]]; wall(nose, W0, W1, { fill: 0.15 }, 0.6);
    // reduction gear in the nose: a drum on the crankshaft drives six pinions, their cage turns the propeller at half the speed
    add(new Mesh().lathe([[-1.72, 0.085], [-1.72, 0.44], [-1.38, 0.44], [-1.38, 0.40], [-1.66, 0.40]], 0, TAU, 44, 0.2).blades({ x: -1.44, r0: 0.40, r1: 0.455, n: 46, c0: 0.12, c1: 0.12, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.4 }), { fill: 0.20, weight: 0.6, turn: v => M4.rotX(-v.turn * TAU) });
    for (let k = 0; k < 6; k++) add(new Mesh().lathe([[-0.07, 0.03], [-0.07, 0.10], [0.07, 0.10], [0.07, 0.03]], 0, TAU, 20, 0.3).blades({ x: 0, r0: 0.095, r1: 0.125, n: 14, c0: 0.13, c1: 0.13, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.5 }), { fill: 0.27, weight: 0.6, turn: v => M4.mul(M4.rotX(-v.prop + k / 6 * TAU), M4.mul(M4.move(-1.84, 0.27, 0), M4.rotX(-v.prop * 2.2))) });
    // ring of the ignition cables with a lead to every cylinder of the front row, and two magnetos on the nose
    const harness = new Mesh(), ring = []; for (let k = 0; k <= 60; k++) { const a = W0 + (W1 - W0) * k / 60; ring.push([-1.06, 0.80 * Math.cos(a), 0.80 * Math.sin(a)]); } harness.tube(ring, 0.045, 0.2, 10);
    for (const c of N) if (front(c) && !OPEN[c]) { const A = lean(c) + 0.13; harness.tube([[-1.05, 0.80 * Math.cos(A), 0.80 * Math.sin(A)], [-1.02, 1.02 * Math.cos(A), 1.02 * Math.sin(A)], [ROW[1] - 0.24, 1.18 * Math.cos(A - 0.04), 1.18 * Math.sin(A - 0.04)]], 0.017, 0.5, 6); } add(harness, { fill: 0.26, weight: 0.8 });
    for (const a of [-1.02, 2.42]) add(new Mesh().lathe([[-2.06, 0], [-2.06, 0.10], [-1.98, 0.13], [-1.74, 0.13], [-1.60, 0.10]], 0, TAU, 22, 0.7).place(M4.move(0, 0.56 * Math.cos(a), 0.56 * Math.sin(a))), { fill: 0.25, weight: 0.9 });

    // blower behind the cylinders: impeller in its case, nine pipes carry the mixture out to them
    const blow = [[1.06, 0.72], [1.20, 0.80], [1.42, 0.80], [1.56, 0.62], [1.72, 0.46], [2.10, 0.42], [2.36, 0.42]]; wall(blow, W0, W1, { fill: 0.16 }, 0.45, 0.04);
    add(new Mesh().lathe([[1.62, 0.08], [1.50, 0.12], [1.36, 0.36], [1.32, 0.52], [1.29, 0.52], [1.29, 0.08]], 0, TAU, 48, 0.3).blades({ x: 1.44, r0: 0.11, r1: 0.50, n: 14, c0: 0.30, c1: 0.07, t0: 0.6, t1: 0, camber: 0.05, nu: 3, nv: 6, id: 0.5 }), { fill: 0.25, weight: 0.6, turn: v => M4.rotX(-v.blow) });
    const inlet = new Mesh(); for (let k = 0; k < 9; k++) { const a = (k + 0.25) / 9 * TAU, p = (x, r, b = a) => [x, r * Math.cos(b), r * Math.sin(b)]; inlet.tube([p(1.28, 0.74), p(1.24, 1.0), p(1.02, 1.17), p(0.68, 1.22, a + 0.06)], 0.072, k * 0.13, 10); } add(inlet, { fill: 0.17, weight: 0.7 });
    // auxiliary blower drum and the duct from the wing roots
    add(new Mesh().lathe([[2.36, 0.10], [2.36, 0.58], [2.46, 0.66], [2.78, 0.66], [2.90, 0.52], [2.96, 0.20], [2.96, 0]], 0, TAU, 60, 0.15), { fill: 0.17 });

    // six exhaust pipes: three neighbours meet in each, and all leave under the belly
    const ports = [], spot = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    for (let g = 0; g < 6; g++) {
      const mine = [g * 3 + 1, g * 3 + 2, g * 3 + 3], left = g > 2, out = (left ? 1 : -1) * [2.52, 2.72, 2.92][left ? 5 - g : g], R = 1.30 + (left ? 5 - g : g) * 0.05, x = 1.62 - (left ? 5 - g : g) * 0.20, m = new Mesh(), flow = v => Math.max(...mine.map(c => puff(c, v))), all = mine.map(c => { const a = lean(c); return a < -PI ? a + TAU : a; }), far = all.reduce((p, a) => Math.abs(a) < Math.abs(p) ? a : p);
      mine.forEach((c, k) => { const a = all[k]; m.tube([spot(ROW[front(c)] + 0.22, 1.27, a + 0.07), spot(ROW[front(c)] + 0.36, 1.36, a + 0.08), spot(front(c) ? 0.55 : x - 0.42, 1.50, a + 0.09), spot(x - 0.14, 1.42, a + 0.05), spot(x, R, a)], 0.070, 0.1 + k * 0.17, 10); });
      const main = []; for (let k = 0; k <= 14; k++) main.push(spot(x, R, far + (out - far) * k / 14)); main.push(spot(x + 0.14, R + 0.05, out), spot(x + 0.42, R + 0.13, out), spot(2.52, R + 0.21, out)); m.tube(main, 0.105, 0.7, 14, 0.118);
      add(m, { fill: 0.23, weight: 0.9, warm: v => 0.12 * v.heat + 0.22 * v.fire * flow(v) });
      const e = main[main.length - 1], d = [Math.cos(out), Math.sin(out)]; ports.push([...e, d[0], d[1]]);
      add(new Mesh().tube([0, 1, 2, 3, 4].map(q => [e[0] + q * 0.13, e[1] + q * 0.02 * d[0], e[2] + q * 0.02 * d[1]]), 0.105, 0.9, 10, 0.006), { fill: 0, weight: 0, warm: v => flow(v) * (0.30 + v.flame * 2.4) * v.fire, show: v => v.fire * flow(v) > 0.12 });
    }
    // the far half of the round cowling with its flaps
    const cowl = [[-1.60, 1.40]]; for (let k = 0; k <= 14; k++) { const a = k / 14 * PI / 2; cowl.push([-1.70 + 1.5 * (1 - Math.cos(a)), 1.47 + 0.40 * Math.sin(a)]); } cowl.push([1.10, 1.86]); wall(cowl, 3.62, TAU - 0.62, { fill: 0.10, weight: 0.8 }, 0.33, 0.03);
    const flaps = new Mesh(); for (let k = 0; k < 9; k++) { const a = 3.62 + k * 0.226; flaps.lathe([[1.14, 1.86], [1.62, 2.02]], a, a + 0.205, 6, 0.1 + k % 4 * 0.2); } add(flaps, { fill: 0.13, weight: 0.8 });

    // propeller: no spinner, a bare hub with the oil dome in front of it, three long blades
    const px = -2.78, hub = v => M4.rotX(-v.prop - PI / 6); // at rest no blade hides the cylinders
    add(new Mesh().lathe([[px, 0.10], [-1.76, 0.10]], 0, TAU, 20, 0.2), { fill: 0.26, turn: hub });
    const boss = new Mesh().lathe([[px - 0.72, 0], [px - 0.70, 0.08], [px - 0.62, 0.15], [px - 0.46, 0.185], [px - 0.24, 0.19], [px - 0.24, 0.23], [px - 0.16, 0.26], [px + 0.16, 0.26], [px + 0.22, 0.16]], 0, TAU, 40, 0.3); for (let k = 0; k < 3; k++) { const from = boss.n; boss.lathe([[0.10, 0.155], [0.40, 0.155], [0.42, 0.125], [0.66, 0.11]], 0, TAU, 20, 0.6).place(M4.mul(M4.move(px, 0, 0), M4.mul(M4.rotX((k + 0.5) / 3 * TAU), M4.rotZ(PI / 2))), from); } add(boss, { fill: 0.24, turn: hub });
    for (const q of [0, 1]) add(new Mesh().blades({ x: px, r0: 0.56, r1: 2.03 * S, n: 3, c0: 0.2, c1: [0.80, 0.10, 0.93, 0.72], t0: q ? 0.35 : 0.62, t1: q ? 0.95 : 1.28, camber: 0.05, nu: 6, nv: 18, id: 0.2, tip: 1.5 }), { fill: 0.20, turn: hub, blur: 1, show: v => (v.pitch > 0.5) === !!q });

    return {
      parts, piston: true, ratio: 0.5, blades: 3, ports, disc: [px, 0, 2.03 * S], cam: { c: [-0.12, 0.02, 0], D: 11.5, yaw: -0.78, pit: 0.20, w: 6.6, h: 4.3 },
      air: [ // charge air: duct, both blowers, out through the nine pipes. y offset as fifth value
        { share: 0.30, p: [[4.6, 0.02, 0.26, 0, 0.75], [3.3, 0.04, 0.30, 0, 0.5], [2.7, 0.05, 0.45, 0.05, 0.1], [2.0, 0.08, 0.34, 0.1, 0], [1.5, 0.12, 0.38, 0.15, 0], [1.28, 0.62, 0.78, 0.2, 0], [1.05, 1.08, 1.20, 0.2, 0], [0.5, 1.12, 1.24, 0.2, 0]] },
        { share: 0.70, wash: 1, p: [[px - 1.9, 0.5, 4.9, 0, 0], [px, 0.6, 4.8, 0, 0], [px + 1.6, 0.8, 4.6, 0, 0], [px + 3.6, 0.95, 4.5, 0.05, 0], [px + 6.4, 1.3, 4.4, 0, 0]] }],
    };
  };
})();
