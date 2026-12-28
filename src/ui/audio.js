// Brings the sound to the speakers. Three ways, best first: audio thread, worker with a gapless queue,
// the page itself. Which one works depends on the browser and on how the page was opened.
const Output = (() => {
  'use strict';
  const NAMES = ['L', 'R', 'C', 'LFE', 'SL', 'SR'], wait = ms => new Promise(r => setTimeout(r, ms));
  const code = () => document.getElementById('dsp').textContent;

  const src = {
    worklet: name => code() + `\nregisterProcessor('${name}',class extends AudioWorkletProcessor{constructor(){super();this.d=new FlightSound.Desk(sampleRate,m=>this.port.postMessage(m));this.port.onmessage=e=>this.d.message(e.data)}
      process(_,o){this.d.render(o[0],0,o[0][0].length);return true}});`,
    worker: () => code() + `\nlet d;setInterval(()=>postMessage({tick:1}),25);onmessage=({data:m})=>{if(m.rate){d=new FlightSound.Desk(m.rate,s=>postMessage({say:s}));return}if(m.msg){d.message(m.msg);return}
      const b=m.buf||Array.from({length:6},()=>new Float32Array(m.n));d.render(b,0,m.n);postMessage({buf:b},b.map(x=>x.buffer))};`,
  };
  const urls = text => {
    const blob = () => URL.createObjectURL(new Blob([text], { type: 'text/javascript' })), data = () => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(text);
    return location.protocol === 'file:' ? [data, blob] : [blob, data]; // Edge and Chrome refuse blobs for a page opened from disk
  };

  let serial = 0;
  async function viaWorklet(ctx, to, say) {
    if (!ctx.audioWorklet) throw new Error('no audio thread here'); let last; const name = 'desk-' + (++serial);
    for (const u of urls(src.worklet(name))) {
      try {
        await ctx.audioWorklet.addModule(u()); const node = new AudioWorkletNode(ctx, name, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [6] });
        node.port.onmessage = e => say(e.data); node.onprocessorerror = () => say({ dead: true }); node.connect(to);
        return { kind: 'audio thread', late: 0.03, send: m => node.port.postMessage(m), stop: () => { node.port.onmessage = null; node.disconnect(); } };
      } catch (e) { last = e; }
    }
    throw last;
  }

  // short 6-channel buffers one after the other; start times are whole samples, so there is no seam
  function queue(ctx, to, block, lead, request) {
    const sr = ctx.sampleRate; let next = 0, open = 0, gone = false; const free = [];
    const pump = () => { if (gone || ctx.state !== 'running') return; const now = ctx.currentTime * sr; if (next < now + 128) next = Math.ceil((now + 0.03 * sr) / 128) * 128; while (next + open * block < now + lead * sr) { open++; request(block, free.pop()); } };
    const push = ch => { open--; if (gone) return; const b = ctx.createBuffer(6, block, sr); ch.forEach((x, i) => b.copyToChannel(x, i)); free.push(ch); const s = new AudioBufferSourceNode(ctx, { buffer: b }); s.connect(to); s.start(next / sr); next += block; pump(); };
    return { pump, push, stop: () => { gone = true; } };
  }

  async function viaWorker(ctx, to, say) {
    let last;
    for (const u of urls(src.worker())) {
      try {
        const w = new Worker(u()); await new Promise((ok, no) => { w.onmessage = ok; w.onerror = () => no(new Error('worker refused')); setTimeout(() => no(new Error('worker does not answer')), 2500); });
        const q = queue(ctx, to, 2048, 0.2, (n, buf) => w.postMessage({ n, buf }, buf ? buf.map(x => x.buffer) : [])); w.onmessage = ({ data }) => data.buf ? q.push(data.buf) : data.say ? say(data.say) : q.pump(); w.onerror = () => say({ dead: true }); w.postMessage({ rate: ctx.sampleRate });
        return { kind: 'worker', late: 0.2, send: msg => w.postMessage({ msg }), stop: () => { q.stop(); w.terminate(); } };
      } catch (e) { last = e; }
    }
    throw last;
  }

  const here = () => { if (!window.FlightSound) { const s = document.createElement('script'); s.textContent = code(); document.head.append(s); } return window.FlightSound; };
  async function viaPage(ctx, to, say) {
    const d = new (here().Desk)(ctx.sampleRate, say), q = queue(ctx, to, 2048, 0.35, (n, b) => { b = b || Array.from({ length: 6 }, () => new Float32Array(n)); d.render(b, 0, n); q.push(b); }), t = setInterval(q.pump, 25);
    return { kind: 'page', late: 0.35, send: m => d.message(m), stop: () => { q.stop(); clearInterval(t); } };
  }
  // everything moves, nothing sounds: for looking only, or when there is no sound device
  function silent(say) {
    const sr = 48000, d = new (here().Desk)(sr, say), b = Array.from({ length: 6 }, () => new Float32Array(128)); let last = performance.now(), owed = 0;
    const t = setInterval(() => { const now = performance.now(); owed = Math.min(owed + (now - last) * sr / 1000, sr * 0.3); last = now; while (owed >= 128) { d.render(b, 0, 128); owed -= 128; } }, 16);
    return { kind: 'silent', max: 0, mode: 'silent', send: m => d.message(m), stop: () => clearInterval(t), close() { clearInterval(t); } };
  }

  // call inside a click. mode: auto, 5.1, stereo, headphones
  const meant = (mode, max) => mode === 'auto' ? (max >= 6 ? '5.1' : 'stereo') : mode === '5.1' && max < 6 ? 'stereo' : mode;
  async function open(mode, tell) {
    let shut = false; const say = m => shut || tell(m);
    let ctx = new AudioContext({ latencyHint: 0.05 }); if (ctx.sampleRate > 48000) { ctx.close(); ctx = new AudioContext({ latencyHint: 0.05, sampleRate: 48000 }); }
    const dest = ctx.destination, max = dest.maxChannelCount, real = meant(mode, max);
    const six = real === '5.1', want = six ? 6 : 2; if (dest.channelCount !== want && want <= max) dest.channelCount = want; dest.channelInterpretation = six ? 'discrete' : 'speakers';
    const bus = new GainNode(ctx, { channelCount: 6, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
    if (six) bus.connect(dest); else { const s = new ChannelSplitterNode(ctx, { numberOfOutputs: 6 }), m = new ChannelMergerNode(ctx, { numberOfInputs: 2 }); bus.connect(s); s.connect(m, 0, 0); s.connect(m, 1, 1); m.connect(dest); }
    ctx.resume(); for (let i = 0; i < 60 && ctx.state !== 'running'; i++) await wait(50); if (ctx.state !== 'running') { ctx.close(); throw new Error('no sound device, or the browser blocks sound'); }
    const log = []; let e = null; for (const way of [viaWorklet, viaWorker, viaPage]) { try { e = await way(ctx, bus, say); break; } catch (x) { log.push(way.name + ': ' + x.message); } } if (!e) { ctx.close(); throw new Error(log.join(', ')); }
    e.send({ set: [['format', real]] });
    return Object.assign(e, { ctx, bus, max, mode: real, log, close() { if (shut) return; shut = true; bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012); setTimeout(() => { e.stop(); ctx.close(); }, 120); } }); // fades out first, a wave cut in the middle clicks
  }

  // tells when the number of speakers changes; Firefox updates the number live, Edge and Chrome only in a new context
  function watch(out, changed) {
    if (!out.ctx) return () => {}; const known = out.max; let over = false;
    const look = probe => { if (over || out.ctx.state === 'closed') return; let now = out.ctx.destination.maxChannelCount; if (probe && now === known) { const p = new AudioContext(); now = p.destination.maxChannelCount; p.close(); } if (now !== known && now > 0) { stop(); changed(now, known); } };
    const t = setInterval(() => look(false), 3000), f = () => look(true); navigator.mediaDevices?.addEventListener?.('devicechange', f); const stop = () => { over = true; clearInterval(t); navigator.mediaDevices?.removeEventListener?.('devicechange', f); }; return stop;
  }

  // one speaker after the other, clockwise: soft noise, for the subwoofer a 50 Hz tone
  async function speakerTest(out, step) {
    const { ctx } = out, six = out.mode === '5.1', merge = new ChannelMergerNode(ctx, { numberOfInputs: 6 }), sr = ctx.sampleRate, n = Math.round(1.4 * sr); merge.connect(out.bus);
    try {
      for (const name of six ? ['L', 'C', 'R', 'SR', 'SL', 'LFE'] : ['L', 'R']) {
        const low = name === 'LFE', b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let p = 0, q = 0, s = 0, sum = 0;
        for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = 0.99765 * p + w * 0.099; q = 0.963 * q + w * 0.2965; s = 0.57 * s + w * 1.0527; d[i] = low ? Math.sin(6.28318 * 50 * i / sr) : p + q + s + w * 0.1848; sum += d[i] * d[i]; }
        const g = Math.pow(10, (low ? -30 : -26) / 20) / Math.sqrt(sum / n), r = 0.03 * sr; for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, i / r, (n - 1 - i) / r);
        const o = new AudioBufferSourceNode(ctx, { buffer: b }); o.connect(merge, 0, NAMES.indexOf(name)); step(name); o.start(); await Promise.race([new Promise(r => { o.onended = r; }), wait(1900)]); if (ctx.state === 'closed') break; await wait(150);
      }
    } finally { merge.disconnect(); step(null); }
  }
  return { NAMES, meant, open, silent, watch, speakerTest };
})();
