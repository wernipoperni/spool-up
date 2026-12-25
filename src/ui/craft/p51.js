// North American P-51D Mustang: switches, the electric start, outline with bubble canopy, cutaway of the Packard Merlin.
(() => {
  'use strict';
  const { FLY } = PlaneKit, { merlin } = ModelKit, { PI, mix, M4, Mesh } = Geo;
  const E = s => s.engines[0], runs = s => E(s).running, tens = v => Math.round(v / 10) * 10;
  const primed = (s, u) => { u.primed = s.prime > s.dose || (u.primed && s.prime > 0.8); return runs(s) || u.primed; };

  Planes.p51 = {
    name: 'North American P-51D Mustang', engine: 'Packard V-1650-7 Merlin, V12 with 27 litres', fact: 'The Merlin again, this time built by the car maker Packard in Detroit. With it the Mustang flew from England to Berlin and back.',
    count: 1, sides: [''], pick: 0, auto: 'Start the Merlin', view: 'beside', quit: ['valve', 'pump'], warmSet: { valve: 1, pump: 1, mags: 1, fuelMix: 1 },
    views: [['beside', 'Beside the exhausts', [1.9, -5.4]], ['front', 'In front', [5.9, -1.6]], ['cockpit', 'Cockpit', [-1.15, 0]]],
    groups: [
      { title: 'Fuel', items: [{ c: 'valve', kind: 'guard', label: 'Fuel valve' }, { c: 'pump', kind: 'toggle', label: 'Booster', tip: 'Electric pump in the tank. Brings the petrol to the engine while its own pump still stands still.' }, { c: 'prime', kind: 'push', label: 'Primer', tip: 'Sprays petrol straight into the cold engine. One click holds the switch for about four seconds.' }, { c: 'fuelMix', kind: 'toggle', label: 'Mixture', tip: 'Down: idle cut-off, no petrol. Up: run. This is also how you stop the engine.' }] },
      { title: 'Start', items: [{ c: 'starter', kind: 'guard', label: 'Starter', tip: 'Lies under a red guard, so that nobody hits it by accident.' }, { c: 'mags', kind: 'knob', label: 'Magnetos', tip: 'Off or both. They make the sparks.' }] },
      { title: 'Cockpit', items: [{ c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'The bubble slides back on a hand crank. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'rpm', label: 'Propeller', at: 1, marks: [[0, '1600'], [1, '3000']] }], marks: [[0, 'Idle'], [1, '61 in']], side: [],
    steps: [
      { do: 'Fuel valve open', de: ['Leg *Fuel valve* um.', 'Der Haupthahn zwischen Tank und Motor. Zu ist er wie ein zugedrehter Gartenschlauch, da kommt vorne nichts raus.'], c: ['valve'], done: (s, u) => u.valve || runs(s), ask: 'Open the fuel valve.' },
      { do: 'Booster pump on', de: ['Schalte *Booster* ein.', 'Eine elektrische Pumpe im Tank, das ist das Surren. Der Motor hat zwar eine eigene Benzinpumpe, aber die dreht sich erst, wenn er läuft. Bis dahin schiebt diese hier.'], c: ['pump'], done: (s, u) => (u.pump && s.pump > 0.85) || runs(s), ready: (s, u) => !u.pump, busy: () => 'The booster pump builds up pressure.', ask: 'Switch on the booster pump and listen for the whirr.' },
      { do: 'Hold the primer', de: ['Drück einmal *Primer*. Der Schalter bleibt von selbst lang genug gedrückt.', 'Jetzt sprüht Benzin direkt in die kalten Zylinder, ungefähr vier Sekunden lang. Kaltes Benzin brennt schlecht, so wie feuchtes Holz im Kamin. Darum gibt es vorher einen kräftigen Schuss Anzünder. In der Spitfire musst du dafür von Hand pumpen, hier reicht ein Knopf.'], c: ['prime'], ready: s => !s.priming, now: s => `${Math.min(s.dose, s.prime).toFixed(1)} of ${s.dose.toFixed(1)} s`, bar: s => s.prime / s.dose, busy: 'The primer sprays petrol into the cylinders.', done: primed, ask: s => s.pump > 0.5 ? 'Press the primer, it holds by itself for some seconds.' : 'The primer needs pressure. Switch on the booster pump first.' },
      { do: 'Starter', de: ['Klapp *Starter* auf und drück ihn.', 'Die Klappe ist da, damit niemand aus Versehen drankommt. Ein Elektromotor dreht jetzt den Propeller, und es zündet mit Absicht noch nichts. Erst soll der Motor ein paarmal leer durchdrehen und sein Öl verteilen.'], c: ['starter'], done: s => runs(s) || E(s).starter || s.catching, ask: 'Lift the guard and press the starter.' },
      { do: 'Magnetos after 6 blades', de: ['Zähl sechs Propellerblätter, dann dreh *Magnetos*.', 'Die Magnete machen die Zündfunken. Kämen sie sofort, könnte ein Zylinder zu früh knallen und den Propeller rückwärts schlagen. Das ist wie auf der Schaukel: erst Schwung holen, dann abspringen.'], c: ['mags'], ready: s => s.blades >= 6 || runs(s), now: s => Math.min(6, Math.floor(s.blades)) + ' of 6 blades', bar: s => s.blades / 6, busy: s => `Let the starter turn the propeller first, ${Math.min(6, Math.floor(s.blades))} of 6 blades.`, done: (s, u) => u.mags, ask: 'Six blades are through. Magnetos to both.' },
      { do: 'Mixture on when it fires', de: ['Sobald er hustet und losläuft: *Mixture* nach oben, und zwar flott.', 'Bis jetzt brennt nur das Benzin vom Primer, das reicht für ein paar Sekunden. Mit diesem Hebel bekommt er dauerhaft welches. Legst du ihn zu spät um, geht er wieder aus, wie ein Lagerfeuer, auf das niemand Holz nachlegt. Kommt er gar nicht, drück noch mal *Primer*.'], c: ['fuelMix'], ready: s => s.catching, now: s => tens(E(s).rpm) + ' rpm', bar: s => E(s).rpm / 300, busy: s => s.prime < 1 ? 'It turns but does not catch. It wants more petrol: press the primer again.' : 'Single cylinders cough. Get ready with the mixture.', done: (s, u) => u.fuelMix, ask: 'It fires on the primer alone. Mixture to run, quickly.' },
      { do: 'Let it settle', de: ['Nichts drücken, nur zuhören.', 'Aus dem Husten wird ein Bollern, bis alle zwölf Zylinder mitmachen. Der Starter lässt von allein los. Im kalten Leerlauf stolpert so ein Merlin immer ein bisschen, das gehört sich so.'], ready: () => false, now: s => tens(E(s).rpm) + ' rpm', bar: s => E(s).rpm / 700, busy: s => runs(s) ? 'It has caught. Listen to it settle.' : 'One cylinder after the other joins in.', done: (s, u) => { u.since = runs(s) ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 4; } },
    ],
    then: [
      { do: 'Open the throttle', de: ['Schieb den Hebel *Throttle*| rechts unten| nach oben. Die Pfeiltaste nach oben geht auch.', 'Mehr Luft, mehr Benzin, mehr Wumms. Die Anzeige *Manifold* sagt, wie stark der Kompressor Luft in den Motor drückt. Bei 61 ist es doppelt so viel Druck wie draußen.'], main: 1, done: s => E(s).rpm > 2300 },
      { do: 'Fly-by, for the whistle', de: ['Drück *Fly-by*| links unten|. *Take-off* geht auch.', 'Dafür fahren Leute zu Flugschauen. Sechs offene Löcher für die Maschinengewehre sitzen vorne in den Flügeln, und bei hohem Tempo bläst der Wind darüber wie du über eine leere Flasche. Du hörst erst das Heulen, dann den Motor.'], act: 1 },
      { do: 'Shut down: throttle, mixture off', de: ['Hebel ganz nach unten, dann *Mixture* aus. Oder einfach *Shut down* drücken.', 'Eine Mustang stellst du nicht mit der Zündung ab, sondern du lässt sie leer laufen. So bleibt kein Benzin in den heißen Zylindern liegen. Surrt es danach noch leise, ist das die Pumpe. *Booster* macht sie aus.'], main: 1, c: ['fuelMix'], end: 1 },
    ],
    idle: 'The Merlin idles. Open the throttle, or press Fly-by for the whistle.',
    hear: s => {
      const e = E(s);
      if (s.howl) return 'The howl is wind blowing over the open gun ports in the wings, like breath over the neck of a bottle.';
      if (s.priming && s.pump > 0.5) return 'The hiss is petrol spraying into the engine. The pump behind it works a little harder now.';
      if (!e.running) return e.rpm > 20 ? s.mags ? 'The whine is the starter motor, the coughs are single cylinders.' : 'Only the starter motor whines, there is no spark yet. It strains at every compression.' : s.pump > 0.4 ? 'The whirr is the electric booster pump in the tank.' : 'Cold and quiet.';
      if (e.flame > 0.4 && e.boost < 0) return 'Throttle shut: left-over mixture pops in the hot exhaust stubs.';
      if (e.rpm < 1100) return 'Lumpy idle: twelve short stubs, and every cylinder burns a little differently.';
      if (e.rpm > 2500) return 'Close to 300 bangs a second. The big propeller beats underneath, its tips move at almost 260 metres a second.';
      return 'Every bang is worked out from a cylinder that breathes, burns and blows. No recording.';
    },
    dials: [['RPM', 'rpm', 3300, '', 3000], ['Manifold', 'mp', 75, ' in'], ['Coolant', 'temp', 130, ' °C']],
    // straight laminar wing with square tips; the line comes back along the fin and closes with the bubble canopy
    body: [[3.4, 0], [3.3, 0.14], [3.1, 0.26], [2.78, 0.36], [2.7, 0.4], [1.6, 0.45], [1.05, 0.47], [0.62, 1.35], [0.34, 5.3], [0.22, 5.55], [0.0, 5.64], [-0.62, 5.64], [-0.86, 5.52], [-0.93, 5.3], [-1.75, 0.95], [-2.05, 0.46], [-3.4, 0.33], [-4.55, 0.19], [-4.75, 0.5], [-4.92, 1.82], [-5.05, 1.99], [-5.6, 2.0], [-5.72, 1.85], [-5.86, 0.16], [-6.2, 0.07], [-6.45, 0.05], [-6.45, 0],
      [-3.0, 0], [-2.7, 0.10], [-2.2, 0.22], [-1.6, 0.31], [-0.9, 0.33], [-0.3, 0.28], [0.1, 0.17], [0.22, 0]],
    pods: [{ x: 2.65, y: 0, w: 0.64, l: 2.1 }], prop: [2.95, 1.70], box: [7, -7.7, 6.5], tail: null,
    pass: [650, 28, 180, 800], // fly-by: km/h, metres, slowest, fastest
    fly: 'A shallow dive: 650 km/h, 28 m above your head. First comes the howl, then the engine.', speed: 0.92,
    away: { runway: [150, 20], reach: 1000, size: 5.6, turn: 0.30 },
  };

  // The shared V-12 with the broad cuffed blades of the Mustang, its long pointed spinner, short exhaust stubs behind a shroud,
  // and the air scoop under the nose: the carburettor breathes through a duct that runs below the engine to the back.
  Models.p51 = () => {
    const m = merlin({ ratio: 0.479, radius: 1.70, chord: [0.70, 0.30, 0.90, 0.62], spinner: [0.52, 1.24], stub: { path: [[0, -0.02, 0.03], [0.02, 0.07, 0.03], [0.07, 0.12, 0.025], [0.14, 0.15, 0.015], [0.23, 0.17, 0.005]], r: [0.066, 0.060] } });
    const add = (q, o) => m.parts.push(Object.assign({ fill: 0.16, weight: 1, heat: 0 }, o, { m: q })), top = -0.62, low = -0.95, x0 = -1.98, x1 = 2.72;
    // duct, open towards the viewer, with the lip of the scoop in front and the bend up into the supercharger behind
    const skin = [[top, 0.02], [top, -0.27], [top - 0.07, -0.34], [low + 0.07, -0.34], [low, -0.27], [low, 0.30]], inner = skin.map(([y, z]) => [y + (y > -0.75 ? -0.035 : 0.035), z + (z < -0.3 ? 0.035 : 0)]);
    add(new Mesh().extrude(skin, x0, x1, 0.30, false).extrude(inner, x0, x1, 0.36, false), { fill: 0.13, weight: 0.9 });
    const ribs = new Mesh(); for (let k = 0; k < 5; k++) ribs.extrude([[low + 0.035, 0.28], [low + 0.035, -0.26], [low + 0.075, -0.26], [low + 0.075, 0.28]], mix(-1.2, 2.2, k / 4) - 0.012, mix(-1.2, 2.2, k / 4) + 0.012, 0.6); add(ribs, { fill: 0.2, weight: 0.6 });
    const loop = (y, z, h, w, n = 40) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = v => Math.sign(v) * Math.pow(Math.abs(v), 0.45); return [y + h * q(c), z + w * q(s)]; }); // rounded box
    add(new Mesh().tube(loop(0, 0, 0.20, 0.37, 48).map(([y, z]) => [y, 0, z]), 0.042, 0.1, 8).place(M4.mul(M4.move(x0, (top + low) / 2, 0), M4.rotZ(PI / 2 + 0.12))), { fill: 0.28 }); // drawn lying down, then put upright
    const bend = q => [2.96 + 0.52 * Math.sin(q * PI), -0.333 - 0.452 * Math.cos(q * PI), 0];
    add(new Mesh().tube([[x1 - 0.12, -0.785, 0], ...Array.from({ length: 19 }, (_, k) => bend(k / 18))], 0.17, 0.44, 20, 0.20), { fill: 0.2 });
    // shroud around the exhaust stubs: a flat ring lying on the side of the near bank
    const h0 = 1.13, lean = PI / 6, u = 0.27; add(new Mesh().tube(loop(0.24, 0, 1.24, 0.17, 60).map(([x, w]) => [x, (h0 + w) * Math.cos(lean) - u * Math.sin(lean), (h0 + w) * Math.sin(lean) + u * Math.cos(lean)]), 0.02, 0.9, 6), { fill: 0.3, weight: 0.9 });
    m.air[0].p.splice(0, 2, [-4.0, 0.04, 0.36, 0, -0.70], [x0, 0.02, 0.15, 0, -0.785], [x1, 0.02, 0.14, 0, -0.785], ...[0.2, 0.35, 0.5, 0.65, 0.8, 1].map(q => { const [x, y] = bend(q); return [x, 0, 0.12, 0, y]; })); m.air[0].share = 0.45; m.air[1].share = 0.55;
    Object.assign(m.cam, { c: [0.22, 0.42, 0], w: 7.3, h: 4.3 });
    return m;
  };
})();
