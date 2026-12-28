// Supermarine Spitfire IX with the Rolls-Royce Merlin 66: V-12, 27 litres, twelve single stubs, four-blade
// propeller geared down to 0.477. The engine itself is worked out in piston.js.
// Colour of a fly-by between 800 Hz and 4 kHz: six recordings of flying Spitfires (freesound.org 142901, 142902, 170477, 42968, 33370, 276550).
(F => {
  'use strict';
  const { clamp, mix, Emitter, Piston } = F;
  const ORDER = '1A 6B 4A 3B 2A 5B 6A 1B 3A 4B 5A 2B'; // one cylinder every 60 degrees
  const MERLIN = {
    bore: 0.1372, stroke: 0.1524, rod: 0.256, cr: 6.0, rated: 3000, governor: [1800, 3000], order: Piston.vee(ORDER, 0.155),
    stub: ORDER.split(' ').map(c => (26 + (parseInt(c) * 7 + (c.endsWith('B') ? 3 : 0)) % 6) / 75), // 35 to 41 cm, never all alike
    prop: { blades: 4, diameter: 3.28, ratio: 0.477 }, torn: [4, 1700, 2300],
  };

  F.planes.spitfire = sim => {
    const E = o => new Emitter(sim.sr, o), eng = new Piston(sim, MERLIN), back = (x, y, s) => 0.72 + 0.28 * -x; // stubs point backwards
    const cockpit = o => ({ get cockpit() { const c = eng.canopy; return Object.assign({ g: o.g * mix(1, o.open || 1.35, c), lp: mix(o.lp, 9000, c), az: o.az || 0, spread: o.spread, wet: o.wet, lfe: o.lfe }); } });
    const em = [
      E({ name: 'stubs left', pos: [1.3, 0.55, 1.95], size: 0.9, lfe: 0.30, wet: 0.30, dir: (x, y) => back(x) * (0.62 + 0.38 * y), inside: cockpit({ g: 0.62, lp: 2100, az: 0.42, spread: 0.35 }) }),
      E({ name: 'stubs right', pos: [1.3, -0.55, 1.95], size: 0.9, lfe: 0.30, wet: 0.30, dir: (x, y) => back(x) * (0.62 - 0.38 * y), inside: cockpit({ g: 0.62, lp: 2100, az: -0.42, spread: 0.35 }) }),
      E({ name: 'propeller', pos: [2.9, 0, 1.9], size: 1.6, lfe: 0.45, wet: 0.25, dir: x => 0.45 + 0.75 * Math.sqrt(Math.max(0, 1 - x * x)), inside: cockpit({ g: 0.75, lp: 1500, az: 0, spread: 0.45 }) }),
      E({ name: 'engine block', pos: [1.8, 0, 1.8], size: 1.0, wet: 0.15, dir: () => 1, inside: cockpit({ g: 1.5, lp: 4200, az: 0, spread: 0.3, open: 1 }) }),
      E({ name: 'airframe', pos: [-0.5, 0, 1.6], size: 3, wet: 0.2, dir: x => 0.8 + 0.3 * x, inside: cockpit({ g: 1.1, lp: 2600, az: 0, spread: 1, open: 2.2 }) }),
    ];
    return {
      emitters: em, firstView: 'beside', engine: eng,
      flyby: { from: 520, to: 780, speed: 150, height: 28, side: 0, slant: 0.32, climb: 0.10, ref: 26 },
      views: {
        beside: { at: [2.2, 7, 0], ref: 7, facing: -Math.PI / 2 },
        front: { at: [13, 2, 0], ref: 11, facing: Math.PI },
        cockpit: { inside: true },
        runway: { at: [130, 20, 0], ref: 24, fall: 1.15, facing: -Math.PI / 2 },
        flyby: { fall: 0.85 },
      },
      perf: { accel: 4.2, vr: 40, climb: 14, vmax: 165 },
      thrust: () => clamp((eng.map - 0.45) / 1.75, 0, 1) * clamp(eng.w / 300, 0, 1),
      brakes: () => sim.plane.brake || 0,
      control(n, v) { if (n === 'brake') this.brake = v; else if (n === 'warm') eng.run(); else if (n === 'start') { eng.mags = !!v; if (!v) eng.starter = 0; } else eng.control(n, v); },
      settle: () => eng.settle(),
      step: (dt, s) => eng.step(dt, s), render: n => eng.render(n, em),
      state: () => ({ engines: [eng.look()], mags: eng.mags, prime: eng.prime, canopy: eng.canopy }),
    };
  };
})(FlightSound);
