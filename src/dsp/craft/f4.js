// McDonnell F-4E Phantom II: two General Electric J79-GE-17 side by side, loud, heavy and smoky.
(F => {
  'use strict';
  const { clamp, mix, smooth, Rng, NoiseBank, Tone, Lobe, LARGE, Emitter, J79, AirCart, Burst, roarOf, drowned } = F;

  // The engine itself, its whistle, its start: see j79.js. 52.8 kN dry, 79.6 kN lit, 77 kg of air a second: Wikipedia (J79); worked out from that, the
  // exhaust leaves at 690 and 1,010 m/s. Right engine first, air off at 45 %, idle 65 %, 220 to 420 C at idle and 540 C at most, air hose on the right side, a cartridge
  // of solid fuel in place of the air: F-4E manual by Heatblur. Measured in films: idle at 1,772 and 1,781 to 1,787 Hz, so the two engines
  // differ by half a percent to one percent; air cart with lines at 141, 161, 700 and 1,901 Hz; no howl on the ground, so there is none here.
  // General knowledge, not looked up: lift-off at 165 knots. Estimated: how fast a cartridge turns the engine and how it sounds, how long it burns, the steps of the afterburner.
  const GE17 = {
    quick: 1.35, egt: [350, 540], cutout: 0.45, rasp: 1500, tear: [0.17, 0.15, 0.40],
    jet: { speed: 690, peak: [140, 122, 92], hump: [0.72, 0.95], peak2: 430, finePeak: 1450, shift: [0.24, 0.50] },
    ab: { speed: 1010, gain: 6.4, delay: 0.35 },
    lv: { rows: 0.017, breath: 0.016, dry: 0.022, rasp: 0.20, shake: 0.016, growl: 0.038, fine: 0.098, jet: 0.132, light: 0.10, abBang: 0.36, kick: 0.24, air: 0.80 },
  };
  const RPM = [7512, 7460], CHARGE = 13; // seconds a cartridge burns

  F.planes.f4 = sim => {
    const sr = sim.sr, rng = new Rng(4), E = o => new Emitter(sr, o), T = () => new Tone(sr, rng), N = (lo, hi, oct = 1.1, q = 1.2) => new NoiseBank(sr, rng, lo, hi, oct, q), hit = () => new Burst(sr, rng), hill = (f, mid, w) => Math.exp(-w * Math.pow(Math.log2(f / mid), 2));
    const eng = RPM.map((rpm, i) => new J79(sim, Object.assign({}, GE17, { rpm1: rpm, rpm2: rpm, quick: [1.31, 1.35][i], accel: [0.126, 0.131][i] }))), wayOut = roarOf(131, 14, eng[0].o), Y = [0.75, -0.75];
    const cart = new AirCart(sim, { hz: 700, idle: 0.50, up: 4.5, wind: 5, level: 0.0095, noise: 0.9, lines: [[0.2014, 0, 3, 0.12], [0.23, -2, 1, 0.12], [1, 2, 1, 0.14], [2.716, 0, 0, 0.14], [1.86, -8, -12, 0.2]] });
    const pit = (g, lp, az, spread, lfe) => ({ cockpit: { g, lp, az, spread, lfe, wet: 0.12 } }), flying = s => s.fly ? s.fly.f.speed : s.motion === 'stand' ? 0 : s.speed;
    const em = [], jets = [];
    eng.forEach((e, i) => {
      const s = Math.sign(Y[i]);
      em.push(E({ name: 'intake', pos: [3.6, 1.35 * s, 2.0], size: 1.1, lfe: 0.05, wet: 0.16, dir: drowned(x => 0.50 + 0.50 * smooth(-0.75, 0.5, x), e, 3.5), shade: () => 7000, inside: pit(0.30, 1800, 2.5 * s, 0.5, 0.05) }),
        E({ name: 'nozzle', pos: [-4.4, Y[i], 1.6], size: 1.1, lfe: 0.24, wet: 0.18, dir: x => 0.42 - 0.58 * x, inside: pit(0.36, 440, 2.8 * s, 0.6, 0.35) }));
      jets.push({ pos: [-9.5, Y[i] * 1.15, 1.7], size: 5.5, lfe: 0.62, wet: 0.26, big: wayOut.big, fine: wayOut.fine, split: wayOut.split, now: e.now, inside: pit(0.40, 250, 2.9 * s, 0.8, 0.5) });
    });
    const ground = E({ name: 'ground shake', pos: [-10, 0, 1], size: 12, lfe: 0.60, wet: 0, dir: x => 0.7 - 0.3 * x, inside: pit(0.4, 200, Math.PI, 1, 0.6) });
    const hose = E({ name: 'air cart', pos: [0.5, -7.0, 0.9], size: 1.4, lfe: 0.06, wet: 0.2, dir: () => 1, inside: pit(0.22, 1100, -2.0, 0.4, 0.05) });
    const belly = E({ name: 'cartridge', pos: [-0.6, 0, 0.9], size: 1.6, lfe: 0.16, wet: 0.2, dir: () => 1, inside: pit(0.5, 1300, Math.PI, 0.6, 0.25) });
    const gear = E({ name: 'wheels', pos: [-1.0, 0, 0.4], size: 5, lfe: 0.34, wet: 0.14, dir: () => 1, inside: pit(0.8, 900, Math.PI, 0.7, 0.35) });
    const air = E({ name: 'airframe', pos: [0, 0, 2.3], size: 10, lfe: 0.14, wet: 0.1, dir: () => 1, inside: pit(1.3, 3200, 0, 1, 0.15) });
    const pod = E({ name: 'cockpit', outside: false, inside: pit(1, 9000, 0, 0.9, 0.04) });
    em.push(ground, hose, belly, gear, air, pod);
    const cool = N(120, 11000), wind = N(30, 9000), roll = N(25, 1200, 1.2), skid = N(500, 5000, 2, 3), blast = N(80, 11000), hum = [T(), T()], land = hit(), joint = hit(), relay = hit(), bang = hit(), crackle = hit(), shake = [new Lobe(sr, rng, LARGE, 0.12, 0.9), new Lobe(sr, rng, LARGE, 0.07, 0.6)];
    const crank = [0, 0], fire = [0, 0], shot = [0, 0], free = [0, 0]; let brake = 0, live = 0, count = 0, was = '', squeal = 0, road = 0, charges = 0, hiss = 0;

    const start = (i, v) => {
      const e = eng[i]; if (!v) { crank[i] = 0; if (!fire[i]) e.starter = false; return; } if (e.n2 >= e.o.cutout) return;
      if (cart.ready) crank[i] = 1; else if (charges && !shot[i]) { shot[i] = 1; free[i] = 0; fire[i] = CHARGE; bang.hit(0.42, 62, 0.8, 0.012, 0.16, 0.55); crackle.hit(0.22, 900, 0.5, 0.004, 0.10); }
    };
    return {
      emitters: em, jets, firstView: 'beside', engines: eng, cart,
      flyby: { from: 1300, to: 1900, speed: 250, height: 60, side: 0, slant: 0.26, climb: 0.10, ref: 60 },
      views: {
        beside: { lift: 2, at: [-4, 14.5, 0], ref: 15, facing: -Math.PI / 2 },
        front: { trim: -5, lift: 5, at: [19, 3.6, 0], ref: 17, facing: Math.PI },
        behind: { trim: -2, at: [-40, 18, 0], ref: 28, facing: -0.44 },
        cockpit: { inside: true },
        runway: { trim: -1, at: [390, 52, 0], ref: 52, fall: 1.15, facing: -Math.PI / 2 }, flyby: { fall: 0.85 },
      },
      perf: { accel: 7.0, vr: 85, climb: 45, vmax: 330, pays: true },
      thrust: () => eng.reduce((a, e) => a + Math.pow(e.n1, 2) * (0.66 + 0.34 * e.ab), 0) / 2 - (sim.motion === 'air' ? 9.81 / 7.0 * sim.rise / Math.max(30, sim.speed) : 0),
      brakes: () => brake,
      airSource: i => cart.ready || !!charges && !shot[i] || fire[i] > 0,
      control(n, v) {
        const i = +n.slice(-1) - 1, k = n.slice(0, -1);
        if (n === 'throttle') for (const e of eng) e.set = clamp(v, 0, 1);
        else if (n === 'reheat') for (const e of eng) e.abSet = v;
        else if (n === 'apu') { if (!!v !== cart.on) relay.hit(0.05, v ? 480 : 390, 1.5, 0.001, 0.035, 0.7); cart.on = !!v; }
        else if (n === 'charge') charges = v ? 1 : 0;
        else if (n === 'brake') brake = v;
        else if (n === 'warm') { cart.on = false; crank.fill(0); fire.fill(0); eng.forEach(e => e.warm()); live = 1; }
        else if (eng[i]) { if (k === 'starter') start(i, v); else if (k === 'fuel') eng[i].fuel = !!v; else if (k === 'throttle') eng[i].set = clamp(v, 0, 1); else if (k === 'reheat') eng[i].abSet = v; }
      },
      settle(flying) { for (const e of eng) { e.lever = flying ? 1 : e.set || 0; e.abWant = flying ? 1 : e.abSet || 0; e.settle(); } },
      step(dt, s) {
        if (!cart.on) crank.fill(0); cart.want = crank[0] || crank[1]; cart.step(dt);
        eng.forEach((e, i) => {
          const f = s.fly && e.running; if (fire[i]) fire[i] = Math.max(0, fire[i] - dt); if (!fire[i] && e.n2 < 0.05 && !e.lit) shot[i] = 0; // the crew puts in a new one
          if (fire[i] && e.n2 >= e.o.cutout) free[i] = 1; // once the starter has let go, the rest of the cartridge blows past it
          e.o.motor = fire[i] ? 0.60 : 0.26; e.o.motorTau = fire[i] ? 7 : 15; const pulled = e.starter = fire[i] > 0 && !free[i] && e.n2 < e.o.cutout || !!crank[i] && (cart.blows || e.starter);
          e.lever = f ? 1 : e.set || 0; e.abWant = e.light(f ? 1 : e.abSet || 0, dt); e.step(dt, s); if (pulled && !e.starter) crank[i] = 0;
        });
        live = clamp(live + (cart.on || eng.some(e => e.running) ? dt / 1.5 : -dt / 2), 0, 1); hiss += (fire.reduce((a, x) => a + smooth(0, 2.5, x), 0) - hiss) * Math.min(1, dt * 9);
        if (was === 'air' && s.motion === 'roll') { land.hit(0.42, 44, 1, 0.006, 0.16, 0.5); squeal = 1; } was = s.motion; squeal = Math.max(0, squeal - dt / 0.5);
        if (s.motion === 'roll' && s.speed > 4) { road += s.speed * dt / 11; if (road > 1) { road -= 1; joint.hit(0.06 * clamp(s.speed / 60, 0.2, 1), 48, 1.1, 0.004, 0.05, 0.6); } }
      },
      render(len, s) {
        eng.forEach((e, i) => e.render(len, em[i * 2].buf, em[i * 2 + 1].buf));
        const speed = flying(s), flow = speed / 100, run = eng.some(e => e.running) ? 1 : 0, force = eng.reduce((a, e) => a + Math.pow(e.n1, 3) * e.heat * (0.45 + 0.55 * e.ab), 0) / 2;
        if (force > 0.002) { const g = Math.sqrt(force) * (s.fly ? 0.7 : 1); shake[0].add(ground.buf, 34, 0.056 * g, 0.24); shake[1].add(ground.buf, 56, 0.044 * g, 0.22); }
        if (s.view !== 'runway' && !s.fly) { cart.render(len, hose.buf); relay.add(hose.buf, len); } // it does not come along
        if ((count++ & 7) === 0) {
          cool.shape(f => (0.004 * live + 0.015 * run) * hill(f, 1000, 0.13)); wind.shape(f => 0.026 * flow * flow * hill(f, 480, 0.13)); skid.shape(f => 0.11 * squeal * hill(f, 1300, 1.6));
          roll.shape(f => (s.motion === 'roll' ? 0.055 * clamp(flow, 0, 1.2) : 0) * hill(f, 80, 0.25)); blast.shape(f => 0.046 * hiss * (hill(f, 2300, 0.32) + 0.55 * hill(f, 260, 0.5)));
        }
        cool.add(pod.buf, 1, len); wind.add(air.buf, 1, len); roll.add(gear.buf, 1, len); skid.add(gear.buf, 1, len); land.add(gear.buf, len); joint.add(gear.buf, len); blast.add(belly.buf, 1, len); bang.add(belly.buf, len); crackle.add(belly.buf, len);
        hum[0].add(pod.buf, 400, 0.0048 * live, 0.05, len); hum[1].add(pod.buf, 1200, 0.0014 * live, 0.10, len);
      },
      state: () => ({ engines: eng.map((e, i) => Object.assign(e.state(), { starter: !!crank[i] || e.starter, burst: fire[i], spent: !!shot[i] && (!fire[i] || !!free[i]) })), apu: { n: cart.n * 100, ready: cart.ready || !!charges, on: cart.on }, blows: cart.blows, charge: !!charges, brake }),
    };
  };
})(FlightSound);
