// North American P-51D Mustang: switches, the electric start, outline with bubble canopy, cutaway of the Packard Merlin.
(() => {
  'use strict';
  const { FLY } = PlaneKit, { merlin } = ModelKit, { PI, mix, M4, Mesh } = Geo;
  const E = s => s.engines[0], runs = s => E(s).running, tens = v => Math.round(v / 10) * 10;
  const primed = (s, u) => { u.primed = s.prime > s.dose || (u.primed && s.prime > 0.8); return runs(s) || u.primed; };

  Planes.p51 = {
    name: 'North American P-51D Mustang', engine: 'Packard V-1650-7 Merlin, V12 with 27 liters', fact: 'The Merlin again, this time built by the carmaker Packard in Detroit. With it the Mustang flew from England to Berlin and back.',
    count: 1, sides: [''], pick: 0, auto: 'Start the Merlin', view: 'beside', quit: ['valve', 'pump'], warmSet: { valve: 1, pump: 1, mags: 1, fuelMix: 1 },
    views: [['beside', 'Beside the exhausts', [1.9, -5.4]], ['front', 'In front', [5.9, -1.6]], ['cockpit', 'Cockpit', [-1.15, 0]]],
    groups: [
      { title: 'Fuel', items: [{ c: 'valve', kind: 'guard', label: 'Fuel valve' }, { c: 'pump', kind: 'toggle', label: 'Booster', tip: 'Electric pump in the tank. Feeds the engine until its own pump takes over.' }, { c: 'prime', kind: 'push', label: 'Primer', tip: 'Sprays fuel straight into the cold engine. One click holds the switch for about four seconds.' }, { c: 'fuelMix', kind: 'toggle', label: 'Mixture', tip: 'Down: idle cut-off, no fuel. Up: run. This is also how you stop the engine.' }] },
      { title: 'Start', items: [{ c: 'starter', kind: 'guard', label: 'Starter', tip: 'Lies under a red guard, so that nobody hits it by accident.' }, { c: 'mags', kind: 'knob', label: 'Magnetos', tip: 'Off or both. They make the sparks.' }] },
      { title: 'Cockpit', items: [{ c: 'canopy', kind: 'toggle', label: 'Canopy', tip: 'The bubble slides back on a hand crank. You hear it from the cockpit.' }, { c: 'brake', kind: 'toggle', label: 'Brake', on: 1 }] },
    ],
    levers: [{ c: 'throttle', label: 'Throttle', main: 1 }, { c: 'rpm', label: 'Propeller', at: 1, marks: [[0, '1600'], [1, '3000']] }], marks: [[0, 'Idle'], [1, '61 in']], side: [],
    steps: [
      { do: 'Fuel valve open', how: ['Flip *Fuel valve*.', 'The main tap between tank and engine. While it’s shut, it’s like a garden hose with the tap turned off: nothing comes out at the front.'], c: ['valve'], done: (s, u) => u.valve || runs(s), ask: 'Open the fuel valve.' },
      { do: 'Booster pump on', how: ['Switch on *Booster*.', 'The whirr is an electric pump in the tank. The engine has a fuel pump of its own, but that one only works once the engine runs. Until then this one does the pushing.'], c: ['pump'], done: (s, u) => (u.pump && s.pump > 0.85) || runs(s), ready: (s, u) => !u.pump, busy: () => 'The booster pump builds up pressure.', ask: 'Switch on the booster pump and listen for the whirr.' },
      { do: 'Hold the primer', how: ['Press *Primer* once. The switch holds itself down long enough.', 'Now fuel sprays straight into the cold cylinders for about four seconds. Cold fuel burns badly, like damp wood in a fireplace. So it gets a good shot of lighter fluid first. In the Spitfire you have to pump by hand, here one button is enough.'], c: ['prime'], ready: s => !s.priming, now: s => `${Math.min(s.dose, s.prime).toFixed(1)} of ${s.dose.toFixed(1)} s`, bar: s => s.prime / s.dose, busy: 'The primer sprays fuel into the cylinders.', done: primed, ask: s => s.pump > 0.5 ? 'Press the primer. It stays on by itself for a few seconds.' : 'The primer needs pressure. Switch on the booster pump first.' },
      { do: 'Starter', how: ['Flip *Starter* open and press it.', 'The cover is there so that nobody touches it by accident. An electric motor now turns the propeller, and nothing fires yet, on purpose. First the engine should turn over a few times and spread its oil.'], c: ['starter'], done: s => runs(s) || E(s).starter || s.catching, ask: 'Lift the guard and press the starter.' },
      { do: 'Magnetos after 6 blades', how: ['Count six propeller blades, then turn *Magnetos*.', 'The magnetos make the sparks. If the sparks came right away, a cylinder could fire too early and kick the propeller backwards. Like on a swing: first build up speed, then jump.'], c: ['mags'], ready: s => s.blades >= 6 || runs(s), now: s => Math.min(6, Math.floor(s.blades)) + ' of 6 blades', bar: s => s.blades / 6, busy: s => `Let the starter turn the propeller first, ${Math.min(6, Math.floor(s.blades))} of 6 blades.`, done: (s, u) => u.mags, ask: 'Six blades are through. Magnetos to both.' },
      { do: 'Mixture on when it fires', how: ['As soon as it coughs and gets going, flip *Mixture* up, and quickly.', 'So far only the fuel from the primer burns, and that lasts for a few seconds. This lever gives it a steady supply. Move it too late and the engine dies, like a campfire nobody puts wood on. If it doesn’t catch at all, press *Primer* again.'], c: ['fuelMix'], ready: s => s.catching, now: s => tens(E(s).rpm) + ' rpm', bar: s => E(s).rpm / 300, busy: s => s.prime < 1 ? 'It turns but doesn’t catch. It wants more fuel: press the primer again.' : 'Single cylinders cough. Get ready with the mixture.', done: (s, u) => u.fuelMix, ask: 'It fires on the primer alone. Mixture to run, quickly.' },
      { do: 'Let it settle', how: ['Press nothing, just listen.', 'The cough turns into a rumble until all twelve cylinders join in. The starter lets go by itself. At a cold idle a Merlin always stumbles a little, that’s how it should be.'], ready: () => false, now: s => tens(E(s).rpm) + ' rpm', bar: s => E(s).rpm / 700, busy: s => runs(s) ? 'It has caught. Listen to it settle.' : 'One cylinder after the other joins in.', done: (s, u) => { u.since = runs(s) ? u.since || s.t : 0; return u.since > 0 && s.t - u.since > 4; } },
    ],
    then: [
      { do: 'Open the throttle', how: ['Push the *Throttle* lever| at the bottom right| up. The up arrow key works too.', 'More air, more fuel, more punch. The *Manifold* gauge shows how hard the supercharger presses air into the engine. At 61 it’s twice the pressure outside.'], main: 1, done: s => E(s).rpm > 2300 },
      { do: 'Fly-by, for the whistle', how: ['Press *Fly-by*| at the bottom left|. *Takeoff* works too.', 'This is what people go to air shows for. Six open holes for the machine guns sit in the front of the wings, and at high speed the wind blows across them, like you do across the top of an empty bottle. First you hear the howl, then the engine.'], act: 1 },
      { do: 'Shut down: throttle, mixture off', how: ['Lever all the way down, then *Mixture* off. Or simply press *Shut down*.', 'You don’t stop a Mustang with the ignition. You let it run dry. That way no fuel is left in the hot cylinders. If something still whirrs quietly afterwards, that’s the pump. *Booster* turns it off.'], main: 1, c: ['fuelMix'], end: 1 },
    ],
    idle: 'The Merlin idles. Open the throttle, or press Fly-by for the whistle.',
    hear: s => {
      const e = E(s);
      if (s.howl) return 'The howl is wind blowing over the open gun ports in the wings, like breath over the neck of a bottle.';
      if (s.priming && s.pump > 0.5) return 'The hiss is fuel spraying into the engine. The pump behind it works a little harder now.';
      if (!e.running) return e.rpm > 20 ? s.mags ? 'The whine is the starter motor, the coughs are single cylinders.' : 'Only the starter motor whines, there’s no spark yet. It strains at every compression.' : s.pump > 0.4 ? 'The whirr is the electric booster pump in the tank.' : 'Cold and quiet.';
      if (e.flame > 0.4 && e.boost < 0) return 'Throttle shut: left-over mixture pops in the hot exhaust stubs.';
      if (e.rpm < 1100) return 'Lumpy idle: twelve short stubs, and every cylinder burns a little differently.';
      if (e.rpm > 2500) return 'Close to 300 bangs a second. The big propeller beats underneath, its tips move at almost 260 meters a second.';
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
