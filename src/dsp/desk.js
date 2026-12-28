// The desk between page and sound: takes orders, swaps aircraft, reports the state 30 times a second.
// Runs in the audio thread, in a worker, or silently on the page itself.
(F => {
  'use strict';
  const { B, Sim } = F;

  class Desk {
    constructor(sr, say) { this.sr = sr; this.say = say; this.keep = { volume: 0.7, sub: 1, format: '5.1', small: 0 }; this.sim = null; this.next = null; this.fade = 0; this.count = 0; this.part = Array.from({ length: 6 }, () => new Float32Array(B)); }

    // { plane, set: [[control, value], ...] }: `set` alone goes to the running aircraft
    message(m) {
      if (m.plane) { this.next = m; return; }
      for (const [n, v] of m.set || []) { if (n in this.keep) this.keep[n] = v; if (this.next && !(n in this.keep)) (this.next.set = this.next.set || []).push([n, v]); else if (this.sim) this.sim.control(n, v); }
    }

    build() {
      const m = this.next; this.next = null; this.sim = new Sim(this.sr, m.plane, Object.assign({}, this.keep, { view: m.view, seed: 11 })); this.id = m.plane; this.fade = 0;
      for (const [n, v] of m.set || []) this.sim.control(n, v);
    }

    render(out, from, len) {
      for (let at = 0; at + B <= len; at += B) {
        // an aircraft leaves softly before the next one is put together in silence
        if (this.next && (!this.sim || this.fade <= 0)) this.build();
        const want = this.next ? -1 : 1, P = this.part; if (!this.sim) { for (let c = 0; c < 6; c++) if (out[c]) out[c].fill(0, from + at, from + at + B); continue; }
        this.sim.process(P, B); const f0 = this.fade, f1 = this.fade = Math.min(1, Math.max(0, f0 + want * B / this.sr / 0.15)); let bad = false;
        for (let c = 0; c < 6; c++) { const o = out[c], p = P[c]; if (!o) continue; for (let j = 0; j < B; j++) { const v = p[j] * (f0 + (f1 - f0) * j / B); if (!(v < 2 && v > -2)) bad = true; o[from + at + j] = bad ? 0 : v; } }
        if (bad) { this.next = { plane: this.id, view: this.sim.view }; this.sim = null; this.say({ trouble: 'sound restarted' }); continue; }
        if (++this.count * B > this.sr / 30) { this.count = 0; this.say({ state: this.sim.state(), id: this.id }); }
      }
    }
  }
  F.Desk = Desk;
})(FlightSound);
