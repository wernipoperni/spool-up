// The three engines as cutaway models.
// part: { m: Mesh, fill, weight, heat, turn(v) -> matrix, warm(v) -> glow 0..n, flare }
// v = what the drawing knows about the engine right now, see draw.js.
(() => {
  'use strict';
  const { PI, TAU, mix, clamp, M4, Mesh } = Geo;
  // A wedge towards the viewer is cut out of every case. Angle 0 = up, 90 degrees = towards the viewer.
  const CUT0 = -0.16, CUT1 = 1.98, R0 = CUT1, R1 = CUT0 + TAU;

  const kit = () => {
    const parts = [], low = v => M4.rotX(v.a1), high = v => M4.rotX(v.a2);
    const add = (m, o = {}) => { parts.push(Object.assign({ fill: 0.16, weight: 1, heat: 0 }, o, { m })); return m; };
    const shell = (outer, inner, o, id) => add(new Mesh().lathe(outer, R0, R1, 96, id).lathe(inner, R0, R1, 96, id + 0.05, 0.6).cap(outer, inner, R0, id + 0.3).cap(outer, inner, R1, id + 0.3), o);
    const row = (x, r0, r1, n, c, turn, o = {}) => add(new Mesh().blades({ x, r0, r1, n, c0: c, c1: c * 0.85, t0: 0.55, t1: 0.95, nu: 3, nv: 3, id: 0.1 + (Math.abs(x) * 3 % 1) * 0.2 }), Object.assign({ turn, weight: 0.42, fill: 0.2 }, o));
    const drum = (p, turn, o, id = 0.3) => add(new Mesh().lathe(p, 0, TAU, 56, id), Object.assign({ turn, fill: 0.13 }, o));
    const pipes = list => { // rings of pipe lying on the core case
      const m = new Mesh(); list.forEach(([x, R, l], q) => { const p = []; for (let k = 0; k <= 50; k++) { const a = R0 + 0.03 + l * k / 50; p.push([x, (R + q % 2 * 0.03) * Math.cos(a), (R + q % 2 * 0.03) * Math.sin(a)]); } m.tube(p, 0.022, 0.7, 8); });
      add(m, { weight: 0.5, fill: 0.2 });
    };
    const fire = (x, r, dx, dr, o = {}) => { const p = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; p.push([x + dx * Math.cos(a), r + dr * Math.sin(a)]); } add(new Mesh().lathe(p, 0, TAU, 72, 0.8), Object.assign({ heat: 2.6, fill: 0.1, weight: 0.7 }, o)); };
    return { parts, add, shell, row, drum, pipes, fire, low, high };
  };

  // --- General Electric GE90-115B ---
  function ge90() {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit();
    const cowlO = [[-2.62, 1.5], [-2.6, 1.6], [-2.5, 1.69], [-2.3, 1.77], [-1.9, 1.85], [-1.2, 1.9], [-0.4, 1.88], [0.4, 1.78], [1.1, 1.62], [1.55, 1.5]], cowlI = [[-2.62, 1.5], [-2.6, 1.43], [-2.5, 1.385], [-2.3, 1.36], [-1.9, 1.385], [-1.2, 1.43], [-0.4, 1.44], [0.4, 1.42], [1.1, 1.42], [1.55, 1.47]];
    shell(cowlO.slice(0, 4), cowlI.slice(0, 4), { fill: 0.25 }, 0.10);
    // the rear sleeve slides back for reverse thrust
    shell(cowlO.slice(3, 7), cowlI.slice(3, 7), { fill: 0.17 }, 0.30);
    shell(cowlO.slice(6), cowlI.slice(6), { fill: 0.17, turn: v => M4.move(v.rev * 0.42, 0, 0) }, 0.34);
    const cascade = new Mesh(); for (let k = 0; k < 6; k++) cascade.lathe([[-0.36 + k * 0.07, 1.50], [-0.33 + k * 0.07, 1.80]], R0, R1, 72, 0.1 + k * 0.13); add(cascade, { weight: 0.7, fill: 0.10, show: v => v.rev > 0.02 });
    const sp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; sp.push([-2.2 + 0.62 * t, 0.43 * Math.pow(t, 0.62)]); }
    drum(sp, low, { fill: 0.2 }, 0.2); drum([[-1.58, 0.43], [-1.05, 0.5], [-1.05, 0.2]], low, { fill: 0.16 }, 0.4);
    add(new Mesh().blades({ x: -1.32, r0: 0.44, r1: 1.4, n: 22, c0: 0.42, c1: 0.62, t0: 0.35, t1: 1.08, camber: 0.1, sweep: 0.16, nu: 8, nv: 12, id: 0.1 }), { turn: low, fill: 0.24, blur: 1 });
    const sw = new Mesh(); // white swirl on the spinner
    for (let k = 0; k < 40; k++) {
      const t = 0.12 + 0.6 * k / 40, a = t * 7, r = 0.43 * Math.pow(t, 0.62) + 0.006, x = -2.2 + 0.62 * t, w = 0.03 + 0.1 * t, N = [-0.6, 0.8 * Math.cos(a), 0.8 * Math.sin(a)];
      sw.vert([x, r * Math.cos(a), r * Math.sin(a)], N, 0.9); sw.vert([x, r * Math.cos(a + w * 3), r * Math.sin(a + w * 3)], N, 0.9);
      if (k) { const q = sw.n - 4; sw.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    add(sw, { turn: low, fill: 0.85 });
    add(new Mesh().blades({ x: -0.32 - 0.25, r0: 0.86, r1: 1.43, n: 30, c0: 0.26, c1: 0.26, t0: -0.25, t1: -0.18, a0: R0, a1: R1, nv: 3, id: 0.2 }), { weight: 0.65, fill: 0.15 });
    const caseO = [[-0.95, 0.8], [-0.7, 0.86], [-0.2, 0.86], [0.3, 0.74], [0.7, 0.66], [1.0, 0.7], [1.5, 0.72], [1.9, 0.74], [2.5, 0.86], [3.05, 0.84], [3.4, 0.72]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.05 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[0.42, 0.79, 2.5], [0.62, 0.79, 3.2], [1.02, 0.79, 2.2], [1.72, 0.79, 3.6], [1.82, 0.79, 2.4]]);
    drum([[-0.88, 0.3], [-0.88, 0.56], [-0.12, 0.6], [-0.12, 0.3]], low, {});
    [-0.78, -0.59, -0.40, -0.21].forEach((x, k) => row(x, 0.57 + k * 0.01, 0.79, 40, 0.12, low));
    drum([[0.02, 0.2], [0.02, 0.4], [0.9, 0.5], [0.9, 0.2]], high, {}, 0.35);
    for (let k = 0; k < 9; k++) { const t = k / 8; row(mix(0.07, 0.87, t), mix(0.4, 0.5, t), mix(0.74, 0.6, t), 36 + k * 3, 0.085, high); }
    drum([[-1.1, 0.11], [3.05, 0.11]], low, { fill: 0.24 }, 0.6);
    const chO = [[1.0, 0.5], [1.05, 0.62], [1.25, 0.65], [1.5, 0.62], [1.6, 0.55]], chI = [[1.0, 0.5], [1.05, 0.4], [1.25, 0.37], [1.5, 0.4], [1.6, 0.46]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 });
    fire(1.3, 0.51, 0.24, 0.085);
    drum([[1.68, 0.2], [1.68, 0.46], [1.98, 0.46], [1.98, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45);
    row(1.75, 0.46, 0.66, 44, 0.12, high, { heat: 1.1 }); row(1.92, 0.46, 0.68, 44, 0.12, high, { heat: 0.8 });
    drum([[2.08, 0.2], [2.08, 0.45], [3.02, 0.42], [3.02, 0.2]], low, { heat: 0.1 }, 0.5);
    [2.15, 2.31, 2.47, 2.63, 2.79, 2.94].forEach((x, k) => row(x, 0.45 - k * 0.006, [0.69, 0.73, 0.77, 0.79, 0.79, 0.77][k], 48, 0.11, low, { heat: 0.5 - k * 0.08 }));
    add(new Mesh().lathe([[3.06, 0.44], [3.24, 0.42], [3.54, 0.3], [3.89, 0.1], [3.99, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    return {
      parts, spin: [247, 977, 7.0, 4.4], cam: { c: [0.02, -0.12, 0], D: 12.2, yaw: -0.62, pit: 0.27, w: 7.8, h: 5.7 },
      air: [ // [x, inner, outer, heat]
        { share: 0.62, p: [[-4.1, 1.35, 1.9, 0], [-2.4, 0.9, 1.34, 0], [-1.0, 0.92, 1.36, 0], [1.5, 0.92, 1.38, 0], [5.3, 0.80, 1.18, 0]] },
        { share: 0.38, p: [[-4.1, 0.75, 1.3, 0], [-2.4, 0.5, 1.0, 0], [-1.0, 0.60, 0.80, 0], [0, 0.44, 0.72, 0], [0.9, 0.51, 0.6, 0.1], [1.25, 0.46, 0.58, 1], [1.7, 0.48, 0.64, 0.95], [3.05, 0.46, 0.74, 0.55], [5.3, 0.36, 0.62, 0.25]] }],
    };
  }

  // --- General Electric F101-GE-102 with afterburner ---
  function f101() {
    const { parts, add, shell, row, drum, pipes, fire, low, high } = kit(), X = 0.35;
    const outO = [[-3.75, 1.02], [-3.7, 1.10], [-3.4, 1.14], [-2.3, 1.10], [-2.1, 1.16], [-1.9, 1.10], [-0.9, 1.04], [0.4, 1.04], [0.45, 1.10], [0.6, 1.10], [0.65, 1.04], [2.45, 1.06], [2.5, 1.12], [2.65, 1.12]], outI = outO.map(([x, r], k) => [x, (k < 2 ? 1.02 : 0.985) - (x > -2 ? 0.0 : 0) + (k > 9 ? 0.02 : 0)]);
    shell(outO, outI, { fill: 0.17 }, 0.30);
    add(new Mesh().blades({ x: -3.52, r0: 0.34, r1: 1.0, n: 20, c0: 0.22, c1: 0.24, t0: 0.02, t1: 0.05, camber: 0.02, nu: 3, nv: 4, a0: R0, a1: R1, id: 0.2 }), { weight: 0.6, fill: 0.14 });
    drum([[-3.78, 0], [-3.7, 0.12], [-3.55, 0.25], [-3.36, 0.34]], null, { fill: 0.2 }, 0.2);
    drum([[-3.34, 0.36], [-2.2, 0.50], [-2.2, 0.2]], low, {}, 0.4);
    add(new Mesh().blades({ x: -3.12, r0: 0.38, r1: 0.965, n: 38, c0: 0.24, c1: 0.28, t0: 0.4, t1: 1.05, camber: 0.1, nu: 4, nv: 7, id: 0.1 }), { turn: low, fill: 0.24, weight: 0.8, blur: 1 });
    add(new Mesh().blades({ x: -2.78, r0: 0.44, r1: 0.97, n: 44, c0: 0.18, c1: 0.18, t0: -0.35, t1: -0.25, a0: R0, a1: R1, nv: 3, nu: 3, id: 0.2 }), { weight: 0.5, fill: 0.13 });
    add(new Mesh().blades({ x: -2.48, r0: 0.48, r1: 0.955, n: 46, c0: 0.2, c1: 0.22, t0: 0.5, t1: 1.05, camber: 0.1, nu: 4, nv: 6, id: 0.3 }), { turn: low, fill: 0.22, weight: 0.7 });
    const caseO = [[-2.1, 0.76], [-1.9, 0.78], [-1.2, 0.72], [-0.65, 0.62], [-0.45, 0.68], [0.05, 0.70], [0.4, 0.72], [0.75, 0.76], [1.0, 0.74]];
    shell(caseO, caseO.map(([x, r], k) => [x, r - (k ? 0.045 : 0.01)]), { fill: 0.15 }, 0.50);
    pipes([[-1.55, 0.80, 2.6], [-1.0, 0.74, 3.3], [-0.5, 0.73, 2.4], [0.2, 0.76, 3.5]]);
    drum([[-1.95, 0.2], [-1.95, 0.46], [-0.72, 0.53], [-0.72, 0.2]], high, {}, 0.35);
    for (let k = 0; k < 9; k++) { const t = k / 8; row(mix(-1.88, -0.78, t), mix(0.46, 0.53, t), mix(0.73, 0.60, t), 38 + k * 3, 0.10, high); }
    drum([[-3.3, 0.09], [0.95, 0.09]], low, { fill: 0.24 }, 0.6);
    const chO = [[-0.62, 0.52], [-0.58, 0.62], [-0.4, 0.645], [-0.15, 0.62], [-0.06, 0.57]], chI = [[-0.62, 0.52], [-0.58, 0.42], [-0.4, 0.40], [-0.15, 0.43], [-0.06, 0.48]];
    add(new Mesh().lathe(chO, R0 - 0.2, R1 + 0.2, 80, 0.2, 0.8).lathe(chI, R0 - 0.2, R1 + 0.2, 80, 0.25, 0.8), { heat: 1, fill: 0.2 });
    fire(-0.34, 0.52, 0.22, 0.08);
    drum([[0.0, 0.2], [0.0, 0.48], [0.22, 0.48], [0.22, 0.2]], high, { heat: 0.35, fill: 0.14 }, 0.45); row(0.11, 0.48, 0.66, 40, 0.14, high, { heat: 1.1 });
    drum([[0.34, 0.2], [0.34, 0.46], [0.92, 0.44], [0.92, 0.2]], low, { heat: 0.12 }, 0.5); row(0.46, 0.46, 0.69, 44, 0.13, low, { heat: 0.6 }); row(0.76, 0.45, 0.71, 44, 0.13, low, { heat: 0.4 });
    add(new Mesh().lathe([[1.0, 0.45], [1.2, 0.42], [1.5, 0.26], [1.75, 0.05], [1.78, 0]], 0, TAU, 48, 0.55), { heat: 0.12, fill: 0.17 });
    // afterburner: fuel rings and flame holders, all glowing when lit
    const ring = (x, r) => new Mesh().lathe([[x, r - 0.05], [x - 0.09, r], [x, r + 0.05]], 0, TAU, 72, 0.6);
    for (const r of [0.30, 0.56, 0.82]) add(ring(1.72, r), { fill: 0.3, weight: 0.8, warm: v => v.ab * 1.9 + v.heat * 0.10 });
    const spray = new Mesh(); for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; spray.tube([[1.55, 0.28 * Math.cos(a), 0.28 * Math.sin(a)], [1.55, 0.9 * Math.cos(a), 0.9 * Math.sin(a)]], 0.012, 0.2 + k % 3 * 0.2, 5); } add(spray, { fill: 0.3, weight: 0.4, warm: v => v.ab });
    // liner with cooling holes, then the variable nozzle: twelve petals that open in afterburner
    shell([[1.3, 0.955], [2.6, 0.955]], [[1.3, 0.935], [2.6, 0.935]], { fill: 0.1, weight: 0.5, warm: v => v.ab * 0.35 }, 0.15);
    const petal = new Mesh(), n = 24; for (let k = 0; k < n; k++) petal.lathe([[2.66, 1.06], [3.05, 0.93], [3.35, 0.80], [3.85, 0.88]], k / n * TAU, (k + 0.94) / n * TAU, 5, 0.1 + (k % 5) * 0.17).lathe([[2.66, 0.97], [3.05, 0.86], [3.35, 0.74], [3.85, 0.865]], k / n * TAU, (k + 0.94) / n * TAU, 5, 0.15 + (k % 5) * 0.17, 0.6);
    add(petal, { fill: 0.18, flare: [2.7, 3.85], warm: v => v.ab * 0.28 });
    return {
      parts, spin: [801, 1514, 4.6, 4.2], cam: { c: [0.55, -0.02, 0], D: 12.0, yaw: -0.56, pit: 0.25, w: 9.5, h: 3.4 }, plume: { x: 3.85, r: 0.80, len: 6.5 },
      air: [
        { share: 0.5, p: [[-5.0, 0.8, 1.25, 0], [-3.7, 0.62, 0.99, 0], [-2.3, 0.80, 0.96, 0], [-1.0, 0.80, 0.95, 0], [1.2, 0.80, 0.93, 0.05], [2.4, 0.70, 0.90, 0.2], [3.35, 0.52, 0.74, 0.3], [6.4, 0.60, 0.95, 0.15]] },
        { share: 0.5, p: [[-5.0, 0.4, 0.95, 0], [-3.7, 0.30, 0.75, 0], [-2.2, 0.52, 0.74, 0], [-0.8, 0.54, 0.61, 0.1], [-0.35, 0.46, 0.58, 1], [0.1, 0.49, 0.65, 0.95], [0.9, 0.46, 0.70, 0.6], [1.7, 0.20, 0.78, 0.45], [3.35, 0.05, 0.70, 0.4], [6.4, 0.05, 0.72, 0.25]] }],
    };
  }

  // --- V-12 with a geared propeller; without options a Rolls-Royce Merlin 60 series ---
  // ratio: turns of the propeller per turn of the crank, radius: of the propeller in metres, chord: outline of a blade [widest, from, to, power] = widest * sin(pi * from..to) ^ power,
  // spinner: [radius, length], stub: { path: five points [backwards, outwards, upwards] from the head, r: [at the head, at the mouth] }, inverted: the cylinders hang down
  function merlin({ ratio = 0.477, blades = 4, radius = 1.64, chord = [0.66, 0.20, 0.93, 0.75], spinner = [0.44, 0.98], stub = {}, inverted = false } = {}) {
    const { path = [[0, -0.02, 0.03], [0.01, 0.09, 0.03], [0.05, 0.15, 0.03], [0.13, 0.19, 0.02], [0.27, 0.225, 0.01]], r: mouth = [0.066, 0.056] } = stub;
    const parts = [], ports = [], S = 2.45; // drawing units per metre
    const add = (m, o = {}) => { parts.push(Object.assign({ fill: 0.16, weight: 1, heat: 0 }, o, { m })); return m; };
    const bore = 0.1372 * S / 2, thr = 0.0762 * S, rod = 0.256 * S, pitch = 0.156 * S, X = k => (k - 2.5) * pitch + 0.15, BANK = [PI / 6, -PI / 6]; // bank A towards the viewer
    // firing order; index = sixth of a turn after cylinder A1
    const ORDER = [[1, 0], [6, 1], [4, 0], [3, 1], [2, 0], [5, 1], [6, 0], [1, 1], [3, 0], [4, 1], [5, 0], [2, 1]], slot = (cyl, bank) => ORDER.findIndex(([c, b]) => c === cyl && b === bank);
    // position along the bank: lathe axis x -> cylinder axis pointing up and out
    const stand = (k, b, s = 0) => M4.mul(M4.move(X(k), 0, 0), M4.mul(M4.rotX(BANK[b]), M4.mul(M4.rotZ(PI / 2), M4.move(s, 0, 0)))); // x -> +y, then lean
    const crown = rod + thr + 0.05 * S, deck = crown + 0.032 * S, foot = rod - thr - 0.02 * S;
    const pin = (k, turn) => BANK[0] - (turn * TAU - slot(k + 1, 0) * PI / 3);
    const reach = (k, b, turn) => { const d = pin(k, turn) - BANK[b]; return thr * Math.cos(d) + Math.sqrt(rod * rod - (thr * Math.sin(d)) ** 2); };
    // how hard cylinder k of bank b burns right now
    const burn = (k, b, v) => { let x = v.turn / 2 - slot(k + 1, b) / 12; x -= Math.floor(x); return v.fire * (x < 0.16 ? Math.exp(-x * 13) : x > 0.985 ? (x - 0.985) / 0.015 : 0); };
    const puff = (k, b, v) => { let x = v.turn / 2 - slot(k + 1, b) / 12 - 0.15; x -= Math.floor(x); return x < 0.3 ? Math.exp(-x * 14) : 0; };

    for (let b = 0; b < 2; b++) {
      const seen = b === 0;
      for (let k = 0; k < 6; k++) {
        // liner, open towards the viewer; angle 0 of the lathe looks along -x here
        const open0 = PI / 2 - 1.25, open1 = PI / 2 + 1.25, O = [[foot, bore + 0.03], [deck, bore + 0.03]], I = [[foot, bore + 0.004], [deck, bore + 0.004]];
        add(new Mesh().lathe(O, open1, open0 + TAU, 30, 0.1 + k * 0.07).lathe(I, open1, open0 + TAU, 30, 0.12 + k * 0.07, 0.7).cap(O, I, open1, 0.5).cap(O, I, open0, 0.5).place(stand(k, b)), { fill: 0.12, weight: 0.8 });
        // piston with two ring grooves
        const P = [[-0.115 * S, 0], [-0.115 * S, bore * 0.9], [-0.05 * S, bore], [-0.018 * S, bore], [-0.018 * S, bore * 0.94], [-0.012 * S, bore * 0.94], [-0.012 * S, bore], [0.0, bore], [0.004 * S, 0]];
        add(new Mesh().lathe(P.map(([x, r]) => [x + 0.05 * S, r]), 0, TAU, 28, 0.35 + k * 0.05), { fill: 0.30, turn: v => stand(k, b, reach(k, b, v.turn)) });
        // connecting rod: big end on the crank pin, small end in the piston
        add(new Mesh().extrude([[-0.011 * S, -0.024 * S], [-0.011 * S, 0.024 * S], [0.011 * S, 0.018 * S], [0.011 * S, -0.018 * S]], 0.0, rod, 0.4 + b * 0.2), {
          fill: 0.24, weight: 0.8, turn: v => {
            const f = pin(k, v.turn), y0 = thr * Math.cos(f), z0 = thr * Math.sin(f), s = reach(k, b, v.turn), y1 = s * Math.cos(BANK[b]), z1 = s * Math.sin(BANK[b]);
            return M4.mul(M4.move(X(k) + (b ? 0.012 : -0.012) * S, y0, z0), M4.mul(M4.rotX(Math.atan2(z1 - z0, y1 - y0)), M4.rotZ(PI / 2)));
          },
        });
        // the flame over the piston
        add(new Mesh().lathe([[0.008 * S, 0], [0.008 * S, bore * 0.96], [deck - crown + 0.05 * S, bore * 0.96], [deck - crown + 0.05 * S, 0]], 0, TAU, 24, 0.85), { fill: 0.02, weight: 0.0, warm: v => burn(k, b, v) * 2.2, show: v => burn(k, b, v) > 0.06, turn: v => stand(k, b, reach(k, b, v.turn) + 0.05 * S) });
        // two valves on top, opening in turn
        for (const e of [0, 1]) add(new Mesh().lathe([[0, 0], [0, 0.026 * S], [0.008 * S, 0.012 * S], [0.02 * S, 0.006 * S], [0.10 * S, 0.006 * S]], 0, TAU, 14, 0.6).place(M4.move(0, 0, e ? 0.032 * S : -0.032 * S)), {
          fill: 0.32, weight: 0.7, turn: v => { let x = v.turn / 2 - slot(k + 1, b) / 12 - (e ? 0.15 : 0.457); x -= Math.floor(x); return stand(k, b, deck - (x < 0.366 ? Math.sin(x / 0.366 * PI) : 0) * 0.014 * S); },
        });
        // exhaust stub, bent backwards, and its flame
        const out = seen ? 1 : -1, y0 = deck + 0.02 * S, side = bore + 0.03, base = (u, w) => { const a = BANK[b], h = y0 + w; return [h * Math.cos(a) - out * u * Math.sin(a), h * Math.sin(a) + out * u * Math.cos(a)]; };
        const pt = (dx, u, w) => { const [y, z] = base(u, w); return [X(k) + dx, y, z]; };
        const bend = path.map(([dx, u, w]) => pt(dx, side + u, w));
        add(new Mesh().tube(bend, mouth[0], 0.2 + k * 0.1, 12, mouth[1]), { fill: 0.24, warm: v => 0.10 * v.heat + 0.30 * v.fire * puff(k, b, v) });
        const e0 = bend[bend.length - 1]; ports.push([...e0, 0, out]); const fl = [0, 1, 2, 3, 4].map(q => [e0[0] + q * 0.10, e0[1] + q * 0.004, e0[2] + out * q * 0.022]);
        add(new Mesh().tube(fl, mouth[1] * 0.050 / 0.056, 0.9, 10, 0.004), { fill: 0.0, weight: 0, warm: v => puff(k, b, v) * (0.35 + v.flame * 2.4) * v.fire, show: v => v.fire * puff(k, b, v) > 0.12 });
      }
      // cylinder head and the long cam cover on top of the bank
      const L = 6 * pitch, x0 = X(0) - pitch * 0.62, x1 = x0 + L + pitch * 0.24, w = bore + 0.05, t = deck + 0.10 * S, box = (a, c, u, z) => { const m = new Mesh(); m.extrude([[a, -u], [a, z], [c, z], [c, -u]], x0, x1, 0.42); return m; };
      add(box(deck + 0.045 * S, t, w, seen ? 0.0 : w).place(M4.rotX(BANK[b])), { fill: 0.13, weight: 0.8 });
      const lid = []; for (let q = 0; q <= 10; q++) { const a = PI * q / 10; lid.push([t + Math.sin(a) * 0.075 * S, Math.cos(a) * (w + 0.01)]); }
      add(new Mesh().extrude(lid.reverse(), x0 + 0.02, x1 - 0.02, 0.15).place(M4.rotX(BANK[b])), { fill: 0.24, weight: 1 });
      // back wall of the cylinder block
      const wall = [[foot, -w], [t, -w], [t, -w + 0.03], [foot, -w + 0.03]]; add(new Mesh().extrude(wall, x0, x1, 0.66).place(M4.rotX(BANK[b])), { fill: 0.11, weight: 0.8 });
    }
    // crankshaft: six throws in three planes
    const cs = new Mesh();
    for (let k = 0; k <= 6; k++) cs.lathe([[X(k) - pitch * 0.5 - 0.055, 0], [X(k) - pitch * 0.5 - 0.055, 0.085], [X(k) - pitch * 0.5 + 0.055, 0.085], [X(k) - pitch * 0.5 + 0.055, 0]], 0, TAU, 20, 0.3);
    for (let k = 0; k < 6; k++) {
      const a = pin(k, 0), from = cs.n; cs.lathe([[-0.09, 0], [-0.09, 0.07], [0.09, 0.07], [0.09, 0]], 0, TAU, 18, 0.5).place(M4.move(X(k), thr, 0), from);
      for (const s of [-1, 1]) cs.extrude([[thr + 0.08, -0.055], [thr + 0.08, 0.055], [0, 0.12], [-0.17, 0.15], [-0.21, 0], [-0.17, -0.15], [0, -0.12]], X(k) + s * 0.115 - 0.025, X(k) + s * 0.115 + 0.025, 0.7);
      const m = M4.rotX(a); cs.place(m, from);
    }
    add(cs, { fill: 0.26, turn: v => M4.rotX(-v.turn * TAU) });
    // crankcase: only the half behind the crankshaft, with its bearing webs
    const bx0 = X(0) - pitch * 0.62, bx1 = X(5) + pitch * 0.62, back = [[foot * 0.98, -0.62 * bore - foot * 0.42], [0.10, -0.60], [-0.12, -0.58], [-0.42, -0.42], [-0.50, -0.02]], thick = back.map(([y, z]) => [y + 0.02, z + 0.035]);
    add(new Mesh().extrude(back, bx0, bx1, 0.2, false).extrude(thick, bx0, bx1, 0.24, false), { fill: 0.12 });
    const web = new Mesh(); for (let k = 0; k <= 6; k++) { const x = X(k) - pitch * 0.5; web.extrude([[0.30, -0.50], [0.12, -0.56], [-0.12, -0.54], [-0.38, -0.40], [-0.44, -0.04], [-0.11, -0.02], [0.10, -0.04]], x - 0.02, x + 0.02, 0.1 + k % 3 * 0.2); } add(web, { fill: 0.10, weight: 0.7 });
    // intake trunk in the vee
    const vee = []; for (let q = 0; q <= 14; q++) { const a = q / 14 * TAU; vee.push([foot + 0.47 * S * 0.52 + 0.09 * Math.cos(a), 0.09 * Math.sin(a)]); } add(new Mesh().extrude(vee, bx0 + 0.1, bx1 + 0.3, 0.55), { fill: 0.18, weight: 0.8 });

    // reduction gear: small wheel on the crankshaft, large one on the raised propeller shaft
    const gx = bx0 - 0.32, up = 0.36, gear = (r, n, x, id) => new Mesh().lathe([[x - 0.08, 0.05], [x - 0.08, r - 0.04], [x + 0.08, r - 0.04], [x + 0.08, 0.05]], 0, TAU, 40, id).blades({ x, r0: r - 0.045, r1: r + 0.02, n, c0: 0.16, c1: 0.16, t0: 0, t1: 0, camber: 0, nu: 1, nv: 1, id });
    const r1 = up * ratio / (1 + ratio), r2 = up / (1 + ratio);
    add(gear(r1 + 0.0, 21, gx, 0.2), { fill: 0.24, weight: 0.7, turn: v => M4.rotX(-v.turn * TAU) }); add(gear(r2, Math.round(21 / ratio), gx, 0.4), { fill: 0.22, weight: 0.7, turn: v => M4.mul(M4.move(0, up, 0), M4.rotX(v.prop)) });
    add(new Mesh().lathe([[gx, 0.055], [bx0, 0.055]], 0, TAU, 16, 0.3), { fill: 0.24, turn: v => M4.rotX(-v.turn * TAU) });
    const gc = [[gx - 0.42, 0.13], [gx - 0.22, 0.24], [gx - 0.14, 0.40], [gx + 0.16, 0.46], [bx0, 0.5]]; { const m = new Mesh().lathe(gc, R0 - 0.2, R1 + 0.2, 60, 0.6).lathe(gc.map(([x, r]) => [x, r - 0.03]), R0 - 0.2, R1 + 0.2, 60, 0.64, 0.6).cap(gc, gc.map(([x, r]) => [x, r - 0.03]), R0 - 0.2, 0.9).cap(gc, gc.map(([x, r]) => [x, r - 0.03]), R1 + 0.2, 0.9); add(m.place(M4.move(0, up * 0.75, 0)), { fill: 0.13 }); }
    // propeller: shaft, spinner and broad blades with varying pitch
    const px = gx - 0.95, [sr, sl] = spinner, hub = v => M4.mul(M4.move(0, up, 0), M4.rotX(v.prop));
    add(new Mesh().lathe([[px, 0.075], [gx, 0.075]], 0, TAU, 20, 0.2), { fill: 0.26, turn: hub });
    const cone = []; for (let k = 0; k <= 12; k++) { const t = k / 12; cone.push([px - (sl - 0.2) + t * sl, sr * Math.pow(Math.sin(t * PI / 2), 0.8)]); } add(new Mesh().lathe(cone, 0, TAU, 48, 0.3).lathe([[px + 0.2, sr], [px + 0.2, 0.08]], 0, TAU, 48, 0.34), { fill: 0.2, turn: hub });
    for (const q of [0, 1]) add(new Mesh().blades({ x: px, r0: sr - 0.04, r1: radius * S, n: blades, c0: 0.3, c1: chord, t0: q ? 0.35 : 0.60, t1: q ? 0.95 : 1.28, camber: 0.05, nu: 6, nv: 16, id: 0.2, tip: 1.6 }), { fill: 0.20, turn: hub, blur: 1, show: v => (v.pitch > 0.5) === !!q });

    // two-stage supercharger behind the engine: two impellers in their casings
    const sx = bx1 + 0.12, imp = (x, r) => new Mesh().lathe([[x - 0.10, 0.06], [x - 0.02, 0.10], [x + 0.06, r * 0.75], [x + 0.08, r], [x + 0.10, r], [x + 0.10, 0.05]], 0, TAU, 48, 0.3).blades({ x: x - 0.03, r0: 0.09, r1: r * 0.96, n: 16, c0: 0.24, c1: 0.07, t0: 0.6, t1: 0.0, camber: 0.05, nu: 3, nv: 6, id: 0.5 });
    const high = v => M4.mul(M4.move(0, 0.12, 0), M4.rotX(v.blow));
    add(imp(sx + 0.34, 0.41), { fill: 0.24, weight: 0.6, turn: high }); add(imp(sx + 0.80, 0.47), { fill: 0.24, weight: 0.6, turn: high });
    const vo = [[sx - 0.06, 0.30], [sx + 0.10, 0.56], [sx + 0.52, 0.60], [sx + 0.60, 0.46], [sx + 0.68, 0.62], [sx + 1.02, 0.66], [sx + 1.14, 0.42], [sx + 1.36, 0.24], [sx + 1.60, 0.22]]; { const inn = vo.map(([x, r]) => [x, r - 0.035]), m = new Mesh().lathe(vo, R0, R1, 72, 0.5).lathe(inn, R0, R1, 72, 0.54, 0.6).cap(vo, inn, R0, 0.8).cap(vo, inn, R1, 0.8); add(m.place(M4.move(0, 0.12, 0)), { fill: 0.15 }); }
    // charge air goes up and forward into the vee, through the cooler box
    add(new Mesh().tube([[sx + 0.36, 0.62, -0.06], [sx + 0.34, 0.98, -0.03], [sx + 0.16, 1.24, 0], [sx - 0.14, 1.28, 0], [sx - 0.32, foot + 0.47 * S * 0.52, 0]], 0.13, 0.4, 14, 0.09), { fill: 0.18, weight: 0.8 });
    // magnetos at the front, one per bank
    for (const z of [0.36, -0.36]) add(new Mesh().lathe([[0, 0], [0, 0.10], [0.24, 0.10], [0.28, 0.06], [0.28, 0]], 0, TAU, 22, 0.7).place(M4.move(gx - 0.06, up + 0.42, z)), { fill: 0.24, weight: 0.8 });

    const vy = foot + 0.47 * S * 0.52, wide = radius / 1.64;
    const model = {
      parts, piston: true, ratio, blades, ports, disc: [px, up, radius * S], cam: { c: [0.05, 0.62, 0], D: 11, yaw: -0.52, pit: 0.30, w: 6.7, h: 4.0 },
      air: [ // charge air: scoop, impellers, up and forward. y offset as fifth value
        { share: 0.35, p: [[sx + 2.7, 0.02, 0.24, 0, 0.12], [sx + 1.5, 0.02, 0.18, 0, 0.12], [sx + 0.9, 0.10, 0.40, 0.1, 0.12], [sx + 0.45, 0.10, 0.36, 0.15, 0.12], [sx + 0.36, 0.0, 0.1, 0.2, 0.75], [sx + 0.1, 0.0, 0.1, 0.2, 1.25], [sx - 0.3, 0.0, 0.06, 0.2, vy], [bx0 + 0.2, 0.0, 0.06, 0.15, vy]] },
        { share: 0.65, wash: 1, p: [[px - 1.9, 0.9, 3.9 * wide, 0, up], [px, 0.8, 3.8 * wide, 0, up], [px + 1.6, 1.15, 3.6 * wide, 0, up], [px + 5.6, 1.3, 3.5 * wide, 0, up]] }],
    };
    if (inverted) { // the same engine in a mirror lying on the floor: the open side stays towards the viewer
      const flip = M4.one(); flip[5] = -1; for (const q of parts) { const turn = q.turn; q.turn = turn ? v => M4.mul(flip, turn(v)) : () => flip; }
      for (const q of ports) q[1] = -q[1]; model.disc[1] = -up; model.cam.c[1] = -model.cam.c[1]; for (const g of model.air) for (const q of g.p) q[4] = -q[4];
    }
    return model;
  }

  window.Models = { b777: ge90, b1b: f101, spitfire: merlin }; // more in ui/craft
  window.ModelKit = { kit, CUT0, CUT1, R0, R1, ge90, f101, merlin };
})();
