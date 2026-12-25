// Messerschmitt Bf 109 G: switches, the start with the hand-cranked flywheel, outline with rounded wing tips, cutaway of the DB 605.
(() => {
  'use strict';
  const { FLY } = PlaneKit, { PI, TAU, M4, Mesh } = Geo;
  const E = s => s.engines[0], runs = s => E(s).running, SWUNG = 10000, strokes = s => Math.min(4, Math.round(s.prime + 0.2));
  let tried = false; // the last pull did not bring it to life
  // enough swing in the flywheel; stays ticked while it runs down a little and while it turns the engine
  const swung = (s, u) => { const e = E(s); if (e.running || s.t < 1) tried = false; else if (e.starter) tried = true; u.swung = e.wheel >= SWUNG || (u.swung && (e.wheel > 8500 || e.starter || e.rpm > 40)); return e.running || u.swung; };

  Planes.bf109 = {
    name: 'Messerschmitt Bf 109 G', engine: 'Daimler-Benz DB 605 A, inverted V12 with 35.7 litres', fact: 'The engine hangs upside down: the crankshaft lies on top and all twelve cylinders point at the ground.',
    count: 1, sides: [''], pick: 0, auto: 'Start the DB 605', view: 'beside', warmSet: { fuel: 1, mags: 1 },
    views: [['beside', 'Beside the exhausts', [1.5, -5.2]], ['front', 'In front', [4.9, -1.6]], ['cockpit', 'Cockpit', [-0.75, 0]]],
    groups: [
      { title: 'Fuel', items: [{ c: 'fuel', kind: 'guard', label: 'Fuel cock' }, { c: 'prime', kind: 'pump', label: 'Primer', tip: 'Hand pump in the cockpit. Sprays petrol into the cold engine.' }] },
      { title: 'Mechanic', items: [{ c: 'crank', kind: 'pump', label: 'Hand crank', tip: 'One click is one turn of the handle on the right side of the nose. It spins up a small heavy flywheel, not the engine.' }] },
      { title: 'Start', items: [{ c: 'mags', kind: 'knob', label: 'Ignition', tip: 'Turned to M1+2 both magnetos make sparks, one for each of the two plugs in every cylinder.' }, { c: 'starter', kind: 'push', label: 'Starter', tip: 'A pull handle. It closes the clutch between flywheel and engine.' }] },
      { title: 'Cockpit', items: [{ c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'Hinged at the side. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1 }], marks: [[0, 'Idle'], [1, '1.42 ata']], side: [],
    steps: [
      { do: 'Fuel cock on', de: ['Leg *Fuel cock* um.', 'Der Haupthahn für das Benzin, so wie der für das Wasser im Keller. Der Tank liegt direkt hinter und unter dem Sitz des Piloten.'], c: ['fuel'], done: (s, u) => u.fuel, ask: 'Open the fuel cock.' },
      { do: 'Primer: 4 strokes', de: ['Drück viermal auf *Primer*.', 'Eine kleine Handpumpe im Cockpit. Sie sprüht Benzin in den kalten Motor, wie Anzünder unter die Grillkohle. Ohne das qualmt es nur.'], c: ['prime'], now: s => strokes(s) + ' of 4', done: (s, u) => { u.primed = s.prime > 3.4 || (u.primed && s.prime > 1); return runs(s) || u.primed; }, ask: s => `Pump the primer four times: ${strokes(s)} of 4.` },
      { do: 'Crank the flywheel up', de: ['Klick immer wieder auf *Hand crank*, bis 10000 rpm erreicht sind. Das sind etwa elf Umdrehungen.', 'Draußen steckt ein Mechaniker eine Kurbel in die Nase. Er dreht damit nicht den Motor, der wäre viel zu schwer, sondern ein kleines Schwungrad. Kennst du Spielzeugautos, die man ein paarmal über den Boden schiebt und dann loslässt? Genau so eins steckt hier drin, nur größer. Das Heulen ist das Rad.'], c: ['crank'], now: s => E(s).wheel + ' rpm', done: swung, ask: s => (tried && !E(s).starter ? 'It did not catch, that was too little swing. Crank again. ' : 'Click the hand crank again and again. ') + `Flywheel ${E(s).wheel} of ${SWUNG} rpm.` },
      { do: 'Ignition to M1+2', de: ['Dreh *Ignition* auf.', 'M1 und M2 sind zwei kleine Stromerzeuger, die der Motor selbst antreibt. Jeder Zylinder hat zwei Zündkerzen, eine von jedem. Das ist wie Gürtel und Hosenträger: Reißt eins, hält das andere.'], c: ['mags'], done: (s, u) => u.mags || runs(s), ask: 'Ignition to M1+2. Now the spark plugs are live.' },
      { do: 'Pull the starter', de: ['Zieh an *Starter*, solange das Rad noch heult.', 'Jetzt beißt eine Kupplung zu und der ganze Schwung geht auf einmal in den Motor. Wie wenn jemand mit Anlauf gegen eine schwere Drehtür rennt. Zu wenig gekurbelt? Dann ruckt der Propeller nur kurz. Probier das ruhig mal aus.'], c: ['starter'], done: s => runs(s) || !!E(s).starter || E(s).rpm > 40, ask: 'Pull the starter while the flywheel still howls.' },
      { do: 'Wait until it catches', de: ['Nichts drücken, nur zuhören.', 'Das Heulen sackt ab, der Propeller ruckt herum, erst knallt ein Zylinder, dann alle zwölf. Klappt es nicht, springt die Liste zurück zur Kurbel. Dann braucht er noch mal Schwung.'], ready: () => false, now: s => Math.round(E(s).rpm / 10) * 10 + ' rpm', bar: s => E(s).rpm / 600, busy: s => runs(s) ? 'It has caught. Listen to it settle.' : s.prime < 1 ? 'It turns but does not catch. It wants more petrol: pump the primer.' : 'The flywheel throws the engine round. Single cylinders catch.', done: (s, u) => { u.since = runs(s) ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 4; } }, // a moment to read and listen
    ],
    then: [
      { do: 'Open the throttle', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Ein Hebel für alles. Er gibt Gas und stellt dabei von selbst den Propeller ein, wie ein Auto mit Automatik. In der Spitfire hast du dafür zwei. Das hohe Pfeifen ist der große Kompressor, der Luft in den Motor presst.'], main: 1, done: s => E(s).rpm > 2300 },
      { do: 'Snap the throttle shut', de: ['Zieh den Hebel aus vollem Lauf ganz nach unten und hör hin.', 'Kein einziger Knall. Bei der Spitfire ploppen jetzt Flammen aus den Rohren. Hier spritzen zwölf kleine Pumpen das Benzin direkt in die Zylinder, und ohne Gas hören sie einfach auf. Wie ein Wasserhahn, der nicht nachtropft.'], main: 1, done: s => s.cut },
      { do: 'Take-off or Fly-by', de: FLY, act: 1 },
      { do: 'Shut down: throttle back, fuel off', de: ['Hebel ganz nach unten, dann *Fuel cock* aus. Oder einfach *Shut down* drücken.', 'Kein Benzin, kein Feuer. Der Propeller bleibt nach ein paar Runden mit einem Ruck stehen, weil die Zylinder die Luft nicht mehr zusammendrücken können.'], main: 1, c: ['fuel'], end: 1 },
    ],
    idle: 'The DB 605 idles. Open the throttle with the mouse or the arrow keys.',
    hear: s => {
      const e = E(s);
      if (!e.running) {
        if (e.starter && e.rpm > 5) return 'The clutch slips and growls while the flywheel gives its swing to the engine.';
        if (e.rpm > 20) return 'Single cylinders fire. Smoke comes from petrol that has not burnt.';
        return e.wheel > 1200 ? `The howl is a flywheel hardly bigger than a dinner plate. Its gears turn it about 150 times for one turn of the crank.` : 'Cold and quiet.';
      }
      if (s.cut) return 'Throttle shut: the injection pumps stop, so nothing burns and nothing pops. Only air is pumped through, and the supercharger sings on.';
      if (e.rpm < 1100) return 'A deep hammering idle. The hard ticking is the injection, twelve little pumps at 90 times the pressure of the air.';
      if (s.fly !== null) return 'The whistle in front of it is the supercharger. Its scoop on the left looks straight ahead.';
      if (e.rpm > 2500) return 'The whistle is the supercharger, one wheel at more than 20,000 rpm. It hangs in oil, so its note slides after the engine.';
      return 'Six bangs in every turn, out of short stubs that sit low, not far above the ground.';
    },
    dials: [['RPM', 'rpm', 3100, '', 2800], ['Flywheel', 'wheel', 14000, ' rpm'], ['Boost', 'mbar', 1500, ' mbar'], ['Coolant', 'temp', 130, ' °C']],
    // small straight wing with round tips; the line comes back along the fin and closes with the narrow framed canopy
    body: [[3.3, 0], [3.24, 0.12], [3.08, 0.23], [2.82, 0.32], [2.66, 0.35], [2.6, 0.38], [1.5, 0.45], [0.86, 0.47], [0.82, 0.7], [0.62, 4.25], [0.52, 4.6], [0.3, 4.86], [0.05, 4.96], [-0.22, 4.88], [-0.4, 4.62], [-0.46, 4.25], [-1.16, 0.85], [-1.4, 0.45], [-2.4, 0.36], [-3.6, 0.22], [-4.3, 0.15], [-4.42, 0.4], [-4.52, 1.2], [-4.66, 1.44], [-4.9, 1.5], [-5.08, 1.42], [-5.16, 1.2], [-5.2, 0.3], [-5.08, 0.09], [-5.55, 0.05], [-5.65, 0.03], [-5.65, 0],
      [-1.62, 0], [-1.5, 0.24], [-0.35, 0.27], [-0.1, 0.22], [0.12, 0]],
    pods: [{ x: 2.45, y: 0, w: 0.58, l: 2.0 }], prop: [2.78, 1.5], box: [6.3, -7.1, 6.0], tail: null,
    pass: [520, 28, 180, 650], // fly-by: km/h, metres, slowest, fastest
    fly: 'Full power, 520 km/h, 28 m above your head.', speed: 0.95,
    away: { runway: [130, 20], reach: 500, size: 5.9, turn: 0.32 },
  };

  // --- Daimler-Benz DB 605 A: the V-12 upside down ---
  // Seen from the left. Crankshaft on top, propeller shaft below it, one big supercharger lying across at the back left,
  // the flywheel of the starter behind the crankshaft with its hand crank sticking out on the far side. Turning directions as in the real one.
  Models.bf109 = () => {
    const parts = [], ports = [], S = 2.45, add = (m, o = {}) => { parts.push(Object.assign({ fill: 0.16, weight: 1, heat: 0 }, o, { m })); return m; }; // S = drawing units per metre
    const { R0, R1 } = ModelKit, bore = 0.077 * S, thr = 0.080 * S, rod = 0.28 * S, pitch = 0.175 * S, X = k => (k - 2.5) * pitch - 0.10, BANK = [PI * 5 / 6, -PI * 5 / 6]; // left bank first, towards the viewer
    // firing order 1-8-5-10-3-7-6-11-2-9-4-12 as [row, bank]; index = sixth of a turn after cylinder 1
    const ORDER = [[1, 1], [2, 0], [5, 1], [4, 0], [3, 1], [1, 0], [6, 1], [5, 0], [2, 1], [3, 0], [4, 1], [6, 0]], slot = (k, b) => ORDER.findIndex(q => q[0] === k + 1 && q[1] === b);
    const stand = (k, b, s = 0) => M4.mul(M4.move(X(k), 0, 0), M4.mul(M4.rotX(BANK[b]), M4.mul(M4.rotZ(PI / 2), M4.move(s, 0, 0)))); // lathe axis -> cylinder axis, hanging down and out
    const crown = rod + thr + 0.05 * S, deck = crown + 0.03 * S, foot = rod - thr - 0.02 * S, OPEN = -PI / 2; // OPEN: side of a liner that faces the viewer
    const pin = (k, turn) => BANK[0] + turn * TAU - slot(k, 0) * PI / 3, reach = (k, b, turn) => { const d = pin(k, turn) - BANK[b]; return thr * Math.cos(d) + Math.sqrt(rod * rod - (thr * Math.sin(d)) ** 2); };
    const since = (k, b, v, at = 0) => { const x = v.turn / 2 - slot(k, b) / 12 - at; return x - Math.floor(x); };
    const burn = (k, b, v) => { const x = since(k, b, v); return v.fire * (x < 0.16 ? Math.exp(-x * 13) : x > 0.985 ? (x - 0.985) / 0.015 : 0); }, puff = (k, b, v) => { const x = since(k, b, v, 0.15); return x < 0.3 ? Math.exp(-x * 14) : 0; };
    const x0 = X(0) - pitch * 0.60, x1 = X(5) + pitch * 0.60;

    for (const b of [0, 1]) {
      const seen = b === 0, out = seen ? -1 : 1, face = seen ? 1 : -1; // out: outer side of the bank in its own frame, face: the same in the picture
      for (let k = 0; k < 6; k++) {
        const O = [[foot, bore + 0.03], [deck, bore + 0.03]], I = [[foot, bore + 0.004], [deck, bore + 0.004]], a0 = OPEN + 1.25, a1 = OPEN - 1.25 + TAU;
        add(new Mesh().lathe(O, a0, a1, 30, 0.1 + k * 0.07).lathe(I, a0, a1, 30, 0.12 + k * 0.07, 0.7).cap(O, I, a0, 0.5).cap(O, I, a1, 0.5).place(stand(k, b)), { fill: 0.12, weight: 0.8 });
        const P = [[-0.065, 0], [-0.065, 0.9], [-0.004, 1], [0.030, 1], [0.030, 0.94], [0.036, 0.94], [0.036, 1], [0.050, 1], [0.054, 0]]; // piston with a ring groove
        add(new Mesh().lathe(P.map(([x, r]) => [x * S, r * bore]), 0, TAU, 28, 0.35 + k * 0.05), { fill: 0.30, turn: v => stand(k, b, reach(k, b, v.turn)) });
        add(new Mesh().extrude([[-0.011, -0.026], [-0.011, 0.026], [0.011, 0.019], [0.011, -0.019]].map(q => q.map(w => w * S)), 0, rod, 0.4 + b * 0.2), {
          fill: 0.24, weight: 0.8, turn: v => {
            const f = pin(k, v.turn), ya = thr * Math.cos(f), za = thr * Math.sin(f), s = reach(k, b, v.turn), yb = s * Math.cos(BANK[b]), zb = s * Math.sin(BANK[b]);
            return M4.mul(M4.move(X(k) + (b ? 0.03 : -0.03), ya, za), M4.mul(M4.rotX(Math.atan2(zb - za, yb - ya)), M4.rotZ(PI / 2)));
          },
        });
        const room = deck - crown + 0.05 * S; add(new Mesh().lathe([[0.02, 0], [0.02, bore * 0.96], [room, bore * 0.96], [room, 0]], 0, TAU, 24, 0.85), { fill: 0.02, weight: 0, warm: v => burn(k, b, v) * 2.2, show: v => burn(k, b, v) > 0.06, turn: v => stand(k, b, reach(k, b, v.turn) + 0.05 * S) }); // the fire under the piston
        for (const e of [0, 1]) { // four valves: exhaust on the outer side, intake towards the vee
          const m = new Mesh(); for (const q of [-1, 1]) { const from = m.n; m.lathe([[0, 0], [0, 0.021 * S], [0.008 * S, 0.010 * S], [0.02 * S, 0.005 * S], [0.10 * S, 0.005 * S]], 0, TAU, 12, 0.6).place(M4.move(0, q * 0.034 * S, (e ? out : -out) * 0.032 * S), from); }
          add(m, { fill: 0.32, weight: 0.6, turn: v => { const x = since(k, b, v, e ? 0.15 : 0.457); return stand(k, b, deck - (x < 0.366 ? Math.sin(x / 0.366 * PI) : 0) * 0.013 * S); } });
        }
        // short exhaust stub, bent backwards and a little up, with its flame
        const at = (dx, u, w) => { const a = BANK[b], h = deck + 0.05 * S + w, r = out * (bore + 0.03 + u); return [X(k) + dx, h * Math.cos(a) - r * Math.sin(a), h * Math.sin(a) + r * Math.cos(a)]; };
        const bend = [[-0.02, -0.03, 0], [-0.01, 0.08, 0], [0.03, 0.15, -0.015], [0.11, 0.20, -0.04], [0.24, 0.235, -0.07]].map(q => at(...q)), end = bend[4]; ports.push([...end, 0.25, face]);
        add(new Mesh().tube(bend, 0.078, 0.2 + k * 0.1, 14, 0.066), { fill: 0.24, warm: v => 0.10 * v.heat + 0.30 * v.fire * puff(k, b, v) });
        add(new Mesh().tube([0, 1, 2, 3, 4].map(q => [end[0] + q * 0.09, end[1] + q * 0.012, end[2] + face * q * 0.020]), 0.055, 0.9, 10, 0.004), { fill: 0, weight: 0, warm: v => puff(k, b, v) * (0.35 + v.flame * 2.4) * v.fire, show: v => v.fire * puff(k, b, v) > 0.12 });
      }
      // cylinder head, the cam cover below it and the wall towards the vee
      const w = bore + 0.05, t = deck + 0.11 * S, lean = M4.rotX(BANK[b]), q0 = seen ? 0 : -w;
      add(new Mesh().extrude([[deck + 0.055 * S, q0], [deck + 0.055 * S, w], [t, w], [t, q0]], x0, x1, 0.42).place(lean), { fill: 0.13, weight: 0.8 });
      const lid = []; for (let q = 10; q >= 0; q--) lid.push([t + Math.sin(PI * q / 10) * 0.07 * S, Math.cos(PI * q / 10) * (w + 0.01)]); add(new Mesh().extrude(lid, x0 + 0.02, x1 - 0.02, 0.15).place(lean), { fill: 0.24 });
      add(new Mesh().extrude([[foot, w], [t, w], [t, w - 0.03], [foot, w - 0.03]], x0, x1, 0.66).place(lean), { fill: 0.11, weight: 0.8 });
    }

    // crankshaft, open crankcase over it with its bearing webs
    const cs = new Mesh(), spin = v => M4.rotX(v.turn * TAU);
    for (let k = 0; k <= 6; k++) { const x = X(k) - pitch / 2; cs.lathe([[x - 0.06, 0], [x - 0.06, 0.09], [x + 0.06, 0.09], [x + 0.06, 0]], 0, TAU, 20, 0.3); }
    for (let k = 0; k < 6; k++) {
      const from = cs.n; cs.lathe([[-0.10, 0], [-0.10, 0.08], [0.10, 0.08], [0.10, 0]], 0, TAU, 18, 0.5).place(M4.move(X(k), thr, 0), from);
      for (const s of [-1, 1]) cs.extrude([[thr + 0.09, -0.06], [thr + 0.09, 0.06], [0, 0.13], [-0.18, 0.16], [-0.23, 0], [-0.18, -0.16], [0, -0.13]], X(k) + s * 0.13 - 0.028, X(k) + s * 0.13 + 0.028, 0.7); cs.place(M4.rotX(pin(k, 0)), from);
    }
    add(cs, { fill: 0.26, turn: spin });
    const hood = [[-0.34, -0.64], [0.06, -0.63], [0.30, -0.52], [0.45, -0.30], [0.50, -0.02], [0.48, 0.12]]; add(new Mesh().extrude(hood, x0, x1, 0.2, false).extrude(hood.map(([y, z]) => [y - 0.03 * (y > 0 ? 1 : 0), z + 0.03]), x0, x1, 0.24, false), { fill: 0.12 });
    const web = new Mesh(); for (let k = 0; k <= 6; k++) { const x = X(k) - pitch / 2; web.extrude([[-0.30, -0.52], [-0.10, -0.60], [0.14, -0.57], [0.40, -0.36], [0.47, -0.04], [0.11, -0.02], [-0.10, -0.05]], x - 0.02, x + 0.02, 0.1 + k % 3 * 0.2); } add(web, { fill: 0.10, weight: 0.7 });

    // reduction gear: 1 to 0.594, the large wheel and the hollow propeller shaft sit below the crankshaft
    const low = -0.56, gx = x0 - 0.30, turnProp = v => M4.mul(M4.move(0, low, 0), M4.rotX(-v.prop)), cog = (r, n, id) => new Mesh().lathe([[gx - 0.09, 0.06], [gx - 0.09, r - 0.04], [gx + 0.09, r - 0.04], [gx + 0.09, 0.06]], 0, TAU, 44, id).blades({ x: gx, r0: r - 0.045, r1: r + 0.02, n, c0: 0.18, c1: 0.18, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id });
    add(cog(0.21, 23, 0.2), { fill: 0.24, weight: 0.7, turn: spin }); add(cog(0.35, 39, 0.4), { fill: 0.22, weight: 0.7, turn: turnProp }); add(new Mesh().lathe([[gx, 0.06], [x0, 0.06]], 0, TAU, 16, 0.3), { fill: 0.24, turn: spin });
    const gc = [[gx - 0.50, 0.14], [gx - 0.30, 0.22], [gx - 0.17, 0.50], [gx - 0.12, 0.60], [gx + 0.18, 0.64], [x0, 0.64]], gi = gc.map(([x, r]) => [x, r - 0.03]); add(new Mesh().lathe(gc, R0 + 0.1, R1, 72, 0.6).lathe(gi, R0 + 0.1, R1, 72, 0.64, 0.6).cap(gc, gi, R0 + 0.1, 0.9).cap(gc, gi, R1, 0.9).place(M4.move(0, low * 0.62, 0)), { fill: 0.13 });
    const px = gx - 0.98; add(new Mesh().lathe([[px, 0.085], [gx, 0.085]], 0, TAU, 20, 0.2), { fill: 0.26, turn: turnProp });
    const cone = []; for (let k = 0; k <= 14; k++) { const t = k / 14; cone.push([px - 0.95 + t * 1.2, 0.56 * Math.pow(Math.sin(t * PI / 2), 0.72)]); } add(new Mesh().lathe(cone, 0, TAU, 48, 0.3).lathe([[px + 0.25, 0.56], [px + 0.25, 0.09]], 0, TAU, 48, 0.34), { fill: 0.2, turn: turnProp });
    for (const q of [0, 1]) add(new Mesh().blades({ x: px, r0: 0.50, r1: 1.5 * S, n: 3, c0: 0.3, c1: [0.84, 0.18, 0.94, 0.62], t0: q ? -0.35 : -0.60, t1: q ? -0.95 : -1.28, camber: -0.05, nu: 6, nv: 16, id: 0.2, tip: 1.5 }), { fill: 0.20, turn: turnProp, blur: 1, show: v => (v.pitch > 0.5) === !!q });

    // Supercharger: a single wheel lying across, its eye towards the viewer. The snail around it opens into the pipe between the banks.
    const sx = x1 + 0.66, sy = -0.46, sz = 0.36, across = M4.mul(M4.move(sx, sy, sz), M4.rotY(PI / 2)), R = 0.42;
    add(new Mesh().lathe([[-0.16, 0], [-0.14, 0.05], [-0.10, 0.08], [-0.02, 0.12], [0.06, R * 0.75], [0.08, R], [0.11, R], [0.11, 0.05]], 0, TAU, 52, 0.3).blades({ x: -0.03, r0: 0.10, r1: R * 0.97, n: 12, c0: 0.26, c1: 0.07, t0: 0.6, t1: 0, camber: 0.05, nu: 3, nv: 6, id: 0.5 }), { fill: 0.26, weight: 0.7, turn: v => M4.mul(across, M4.rotX(-v.blow)) });
    const snail = [], roll = []; for (let k = 0; k <= 44; k++) { const t = k / 44, a = (235 - 325 * t) * PI / 180, r = 0.05 + 0.10 * t, d = R + 0.05 + r; snail.push([sx + d * Math.cos(a), sy + d * Math.sin(a), sz - 0.05]); roll.push(r); }
    const horn = new Mesh(); for (let k = 0; k < 44; k++) horn.tube([snail[k], snail[k + 1]], roll[k], 0.55, 16, roll[k + 1]); add(horn, { fill: 0.17, weight: 0.55 });
    const last = snail[44]; add(new Mesh().tube([last, [last[0] - 0.20, last[1] - 0.02, last[2] - 0.03], [last[0] - 0.42, last[1] - 0.02, 0.18], [x1 - 0.10, -1.06, 0.02], [x1 - 0.5, -1.05, 0], [x0 + 0.25, -1.05, 0]], 0.15, 0.4, 18, 0.11), { fill: 0.20, weight: 0.9 });
    const rim = [[-0.30, 0.30], [-0.27, 0.27], [-0.16, 0.25], [-0.05, 0.30], [0.02, 0.44]], rin = rim.map(([x, r]) => [x, r - 0.025]); add(new Mesh().lathe(rim, 2.2, 5.6, 40, 0.8).lathe(rin, 2.2, 5.6, 40, 0.84, 0.6).cap(rim, rin, 2.2, 0.9).cap(rim, rin, 5.6, 0.9).place(across), { fill: 0.15, weight: 0.8 });
    // the fluid coupling that drives it: two cups that only touch through oil
    for (const s of [0, 1]) add(new Mesh().lathe([[0, 0.05], [0, 0.13], [0.05, 0.22], [0.12, 0.25], [0.12, 0.21], [0.07, 0.14], [0.07, 0.05]], 0, TAU, 40, 0.2 + s * 0.4).place(s ? M4.mul(M4.move(0.62, 0, 0), M4.rotY(PI)) : M4.move(0.34, 0, 0)), { fill: 0.24, weight: 0.8, turn: v => M4.mul(across, M4.rotX(-v.blow * (s ? 0.8 : 1))) });
    add(new Mesh().lathe([[0.1, 0.045], [0.9, 0.045]], 0, TAU, 14, 0.5), { fill: 0.24, turn: () => across });

    // Rear cover, and on its top the starter: the hand crank drives the flywheel through gears, the clutch sits in front of it.
    const rc = [[x1, 0.52], [x1 + 0.10, 0.52], [x1 + 0.20, 0.44], [x1 + 0.24, 0.16]], ri = rc.map(([x, r]) => [x, r - 0.03]); add(new Mesh().lathe(rc, R0, R1, 60, 0.7).lathe(ri, R0, R1, 60, 0.74, 0.6).cap(rc, ri, R0, 0.9).cap(rc, ri, R1, 0.9), { fill: 0.13, weight: 0.8 });
    const wx = x1 + 0.44, wy = 0.42, up = M4.move(wx, wy, -0.10), wheel = v => M4.mul(up, M4.rotX(v.wheel || 0)); // v.wheel: turned by draw.js as soon as it passes the flywheel on
    add(new Mesh().lathe([[0.10, 0.04], [0.10, 0.12], [0.16, 0.14], [0.16, 0.22], [0.06, 0.24], [0.06, 0.33], [0.36, 0.33], [0.36, 0.24], [0.26, 0.22], [0.26, 0.14], [0.32, 0.12], [0.32, 0.04]], 0, TAU, 48, 0.3).blades({ x: 0.21, r0: 0.13, r1: 0.23, n: 6, c0: 0.10, c1: 0.10, t0: 1.57, t1: 1.57, camber: 0, nu: 1, nv: 1, id: 0.5 }), { fill: 0.28, turn: wheel });
    for (const a of [0.4, 0.4 + TAU / 3, 0.4 + TAU * 2 / 3]) add(new Mesh().lathe([[0.44, 0], [0.44, 0.08], [0.54, 0.08], [0.54, 0]], 0, TAU, 18, 0.6).blades({ x: 0.49, r0: 0.075, r1: 0.10, n: 14, c0: 0.10, c1: 0.10, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id: 0.6 }).place(M4.move(0, 0.17 * Math.cos(a), 0.17 * Math.sin(a))), { fill: 0.24, weight: 0.7, turn: () => up });
    const pot = [[-0.10, 0.10], [-0.04, 0.30], [0.02, 0.38], [0.40, 0.38], [0.46, 0.32], [0.60, 0.30], [0.66, 0.10]], pin1 = pot.map(([x, r]) => [x, r - 0.025]); add(new Mesh().lathe(pot, R0, R1, 60, 0.1).lathe(pin1, R0, R1, 60, 0.14, 0.6).cap(pot, pin1, R0, 0.9).cap(pot, pin1, R1, 0.9).place(up), { fill: 0.13, weight: 0.9 });
    add(new Mesh().lathe([[-0.42, 0.05], [0.1, 0.05]], 0, TAU, 14, 0.4).lathe([[-0.30, 0.05], [-0.30, 0.16], [-0.22, 0.16], [-0.22, 0.05]], 0, TAU, 28, 0.5).lathe([[-0.20, 0.05], [-0.20, 0.16], [-0.13, 0.16], [-0.13, 0.05]], 0, TAU, 28, 0.8), { fill: 0.24, weight: 0.8, turn: wheel });
    const hx = wx + 0.49; add(new Mesh().tube([[hx, wy, -0.40], [hx, wy, -1.25]], 0.035, 0.3, 10), { fill: 0.24 }); add(new Mesh().tube([[hx, wy, -1.22], [hx + 0.10, wy + 0.52, -1.22]], 0.032, 0.5, 10), { fill: 0.24 }); add(new Mesh().tube([[hx + 0.10, wy + 0.50, -1.18], [hx + 0.10, wy + 0.50, -1.62]], 0.055, 0.7, 12), { fill: 0.30 });

    // injection pump in the vee, twelve plungers and a pipe to every cylinder; best seen from below
    add(new Mesh().extrude([[-1.36, -0.12], [-1.36, 0.12], [-1.62, 0.12], [-1.62, -0.12]], X(0) - 0.1, X(5) + 0.1, 0.35), { fill: 0.20, weight: 0.9 });
    const lines = new Mesh(); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) lines.tube([[X(k) + s * 0.05, -1.62, s * 0.06], [X(k) + s * 0.05, -1.72, s * 0.08], [X(k) + s * 0.02, -1.66, s * 0.20], [X(k), -1.36, s * 0.34]], 0.016, 0.2 + k % 3 * 0.25, 7); add(lines, { fill: 0.3, weight: 0.6 });

    return {
      parts, piston: true, ratio: 0.594, blades: 3, ports, disc: [px, low, 1.5 * S], cam: { c: [0.10, -0.52, 0], D: 11, yaw: -0.50, pit: 0.22, w: 6.9, h: 4.0 },
      air: [ // [x, inner, outer, heat, height]: into the supercharger, down and forward through the pipe between the banks
        { share: 0.35, p: [[sx + 2.3, 0.02, 0.26, 0, sy], [sx + 0.9, 0.02, 0.30, 0, sy], [sx + 0.2, 0.08, 0.38, 0.1, sy], [sx - 0.1, 0, 0.14, 0.2, -0.95], [x1 - 0.2, 0, 0.09, 0.2, -1.05], [x0 + 0.3, 0, 0.07, 0.15, -1.05]] },
        { share: 0.65, wash: 1, p: [[px - 1.9, 0.9, 3.6, 0, low], [px, 0.8, 3.5, 0, low], [px + 1.6, 1.15, 3.35, 0, low], [px + 5.6, 1.3, 3.25, 0, low]] }],
    };
  };
})();
