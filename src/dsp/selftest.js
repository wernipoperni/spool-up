// Stand-in "aircraft" for checking the shared tools: noise shape, steepening, panning, flyby, limiter.
FlightSound.planes.selftest = sim => {
  const F = FlightSound, e = new F.Emitter(sim.sr, { pos: [0, 0, 1], lfe: 0.5, wet: 0.2, size: 2 });
  const jet = { pos: [-3, 0, 1], size: 3, wet: 0.2, lfe: 0.3, big: () => 1, fine: () => 1, now: new Float64Array(8) }, bank = new F.NoiseBank(sim.sr, new F.Rng(5)), tone = new F.Tone(sim.sr, new F.Rng(9));
  let gain = 0.1, steep = 0, hz = 0, peak = 0;
  return {
    emitters: [e], jets: [jet], firstView: 'side', flyby: { from: 500, to: 700, speed: 120, height: 40, side: 0, slant: 0.35, climb: 0.05, ref: 45 },
    views: { side: { at: [0, -20, 0], ref: 20, facing: Math.PI / 2 }, flyby: {} },
    control(n, v) { if (n === 'gain') gain = v; if (n === 'steep') steep = v; if (n === 'tone') hz = v; if (n === 'peak') peak = v; },
    step() { bank.shape(() => 1); },
    render(n) { if (gain && !peak) bank.add(e.buf, gain); if (hz) tone.add(e.buf, hz, 0.1, 0.2); jet.now.set([peak ? gain : 0, peak ? gain * 0.12 : 0, peak || 100, 0.7, 900, steep, 0.25, 315]); },
    thrust: () => 1, perf: { accel: 5, vr: 60, climb: 12, vmax: 160 }, state: () => ({}),
  };
};
