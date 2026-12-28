// The page itself: builds the panel for the chosen aircraft, passes every switch on to the sound code
// and shows what comes back.
(() => {
  'use strict';
  const { clamp, mix, TAU } = Geo, $ = q => document.querySelector(q), NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const svg = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
  const store = { get: (k, d) => { try { const v = localStorage.getItem('spoolup.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('spoolup.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
  const quiet = location.hash.includes('silent'); // looks only, never opens a sound device

  let out = null, id = null, P = null, s = null, ui = {}, picked = 0, auto = null, hold = null, view = null, flight = null, flying = false, wake = 0, follow = store.get('follow', true), refs = {}, unwatch = () => {}, trip = null, lastSay = '';
  let turn = 0, hot = false, home = null, ending = false, rest = 0, moved = 0; // newest connection, engines ran before it, place at the stand, being shut down, for how long everything stands still, when the flight buttons last changed
  let volume = store.get('volume', 0.7), muted = false, sub = store.get('sub', 0), mode = store.get('mode', 'auto'), small = store.get('small', false);
  const loud = () => muted ? 0 : volume * volume, send = (...set) => out && out.send({ set }), click = kind => send(['click', kind]);

  // --- controls: one place that knows every position ---
  const press = (c, v, from) => {
    const it = refs[c]; if (!it || !P) return; if (from !== 'auto' && from !== 'self' && auto) stopAuto();
    if (it.kind === 'pump') { send([c, 1]); click('pump'); it.el.classList.remove('stroke'); void it.el.offsetWidth; it.el.classList.add('stroke'); return; }
    if (it.kind === 'push' && !it.hold) { send([c, it.v || 1]); click('button'); it.el.classList.remove('stroke'); void it.el.offsetWidth; it.el.classList.add('stroke'); return; }
    v = v === undefined ? !ui[c] : !!v; if (v && c.startsWith('starter') && s && s.apu && !s.apu.ready && !s.engines.some(e => e.running)) { note(P.noPower || 'The starter has no power yet. The APU has to run first.'); click('knob'); return; }
    if (c === 'reverse' && v && mains().some(k => ui[k] > 0.05)) { note('Reverse only unlocks with the levers at idle.'); click('knob'); return; }
    if (/^(fuel|starter)/.test(c)) { if (v) ending = false; else if (c.startsWith('fuel') && running()) { ending = true; rest = 0; } }
    if (c === 'apu' && v) noteUntil = 0; ui[c] = v; send([c, v ? 1 : 0]); if (from !== 'self') click({ toggle: 'toggle', knob: 'knob', push: 'button', guard: 'guard' }[it.kind]); show(c); const m = c.match(/\d$/); if (m) pick(+m[0] - 1);
  };
  const show = c => { const it = refs[c]; if (it && it.sw) { it.el.setAttribute('aria-checked', !!ui[c]); it.el.classList.toggle('on', !!ui[c]); } };
  const lever = (c, v, from) => { // one lever, or all main ones together
    const L = refs[c]; if (!L) return; if (from === 'user' || from === 'one') { hold = null; if (auto) stopAuto(); } v = clamp(v, 0, 1); if (L.stops) v = L.stops.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
    const list = L.main && from !== 'one' ? Object.keys(refs).filter(k => refs[k].main) : [c];
    for (const k of list) {
      const q = refs[k], old = ui[k]; ui[k] = v; q.set(v); if (old === v) continue;
      if (q.main && P.gate) { const g = P.gate, dry = Math.min(1, v / g), ab = v > g + 0.02 ? mix(0.05, 1, (v - g - 0.02) / (0.98 - g)) : 0, n = k.slice(-1); send(['throttle' + n, dry], ['reheat' + n, ab]); if (k === list[0] && (old > g + 0.02) !== (v > g + 0.02)) click('heavy'); }
      else send([k, v]);
      if (k === list[0] && ((q.stops) || (v === 0) !== (old === 0) || (v === 1) !== (old === 1))) click('detent');
    }
  };
  const mains = () => Object.keys(refs).filter(k => refs[k].main), main = () => ui[mains()[0]] || 0;
  const glide = (to, secs) => { hold = { a: main(), to, secs, t: 0 }; }, slide = dt => { if (!hold) return; const h = hold, x = Math.min(1, (h.t += dt) / h.secs); lever(mains()[0], mix(h.a, h.to, x * x * (3 - 2 * x)), 'auto'); if (x >= 1) hold = null; };

  // --- start sequence: the same list guides by hand and runs by itself ---
  const call = (f, ...a) => typeof f === 'function' ? f(...a) : f, running = () => s && s.engines.every(e => e.running), alive = () => s && s.engines.some(e => e.running || e.lit || e.rpm > 30), turning = () => s.engines.some(e => e.running || e.lit || e.n1 > 0.5 || e.n2 > 1.5 || e.rpm > 20);
  const step = () => P.steps.find(q => !q.done(s, ui));
  const startAuto = () => { if (!s) return; if (running()) return shutdown(); ending = false; moved = performance.now(); auto = { t: 0, last: null }; $('#auto').textContent = 'Stop'; };
  const stopAuto = () => { auto = null; label(); };
  const shutdown = () => { stopAuto(); glide(0, 0.6); const k = id; setTimeout(() => { if (k !== id || trip) return; for (const c in refs) if ((/^(fuel|starter|mag)/.test(c) || (P.quit || []).includes(c)) && ui[c]) press(c, 0, 'auto'); note((P.offText || 'Fuel off.') + ' Listen to how long it takes until everything stands still.'); }, 700); };
  const skip = () => { stopAuto(); ending = false; for (const c in P.warmSet) { ui[c] = true; send([c, 1]); show(c); } send(['warm', 1]); if (refs.starter) { ui.starter = false; send(['starter', 0]); show('starter'); } };
  const label = () => { $('#auto').textContent = auto ? 'Stop' : running() ? 'Shut down' : P.auto; $('#skip').hidden = !P || running(); };

  const tie = t => t.replace(/(\d) (?=%|km\/h|m\b|lb\b|rpm\b)/g, '$1\u00a0'); // number and unit stay on one line
  let noteUntil = 0; const note = t => { lastSay = t; noteUntil = performance.now() + 4200; $('#say').textContent = t; };
  function guide(dt) {
    const q = ending ? null : step(), ready = q && (!q.ready || q.ready(s, ui)), now = performance.now();
    const want = ending ? P.then[P.then.length - 1].c.filter(c => ui[c]) : q && ready ? (q.want ? q.want(s) : q.c || []).filter(c => refs[c] && (refs[c].kind === 'pump' || !ui[c])) : [];
    for (const c in refs) refs[c].el.classList.toggle('next', want.includes(c) && !trip);
    if (auto) { auto.t += dt; if (!q) stopAuto(); else if (ready && want.length) { if (auto.last !== q) { auto.last = q; auto.t = 0; } if (auto.t > ((q.c || want).length > 1 || refs[want[0]].kind === 'pump' ? 0.45 : 0.8)) { auto.t = 0; press(want[0], 1, 'auto'); } } }
    // starters let go by themselves
    if (refs.boost) { const r = refs.boost; r.over = ui.boost && s.left <= 0 ? (r.over || 0) + dt : 0; if (r.over > 0.5) { ui.boost = false; show('boost'); } } // the emergency power ran out, its switch drops
    if (s.boosters > 0.6 && refs.starter && !ui.starter) { ui.starter = true; show('starter'); } // the lift-off lights them itself, the switch follows
    for (const c in refs) if (refs[c].kind !== 'toggle' && c.startsWith('starter') && ui[c]) { const e = s.engines[(+c.slice(-1) || 1) - 1]; refs[c].age = (refs[c].age || 0) + dt; if (e.rpm !== undefined ? e.running && e.rpm > 480 : refs[c].age > 0.5 && !e.starter) { ui[c] = false; refs[c].age = 0; send([c, 0]); show(c); } } else refs[c].age = 0;
    if (refs.reverse) { const r = refs.reverse; r.shut = ui.reverse && !s.reverse ? (r.shut || 0) + dt : 0; if (r.shut > 0.5) { ui.reverse = false; send(['reverse', 0]); show('reverse'); } } // it did not unlock
    if (now > noteUntil) {
      let t; if (trip) t = trip.kind === 'fly' ? (trip.boom ? P.boom[!s.path || !s.path.bang || s.t < s.path.bang ? 0 : s.t < s.path.bang + 2.6 ? 1 : 2] : trip.own ? `Your own fly-by: ${kmh(trip.own[0])}, ${trip.own[1]} m ${flight && Hulls[id] ? 'up, right past you' : 'above your head'}.` : P.fly) : s.motion === 'air' ? 'Airborne.' : s.speed > 1 ? (P.off || ['', 'Rolling. You stand beside the runway.'])[1] : trip.wait > 0 || trip.t < 8 ? (P.off || ['Brakes on, power coming up.'])[0] : running() ? 'It stands still. Push the levers, or go back to the stand.' : 'It has come to a stop. Go back to the stand to start again.'; else if (ending) t = want.length ? 'Now the fuel of the others.' : rest ? 'Everything stands still.' : (P.offText || 'Fuel off.') + ' Listen to how long it takes until everything stands still.'; else if (q) t = ready ? call(q.ask, s) : call(q.busy, s); else t = mains().some(k => ui[k] > 0.06) ? P.name + (P.gate && s.engines[0].ab > 0.1 ? `, full ${P.burner || 'afterburner'}.` : ', running.') : P.idle;
      if (t !== lastSay) $('#say').textContent = tie(lastSay = t);
    }
    const h = PlaneKit.glides(s) || P.hear(s); if (h !== guide.h) { guide.h = h; $('#hear').textContent = tie(h); }
    if (document.body.classList.contains('pulling')) { const [b, d] = $('#held').children; if (b.textContent !== $('#say').textContent) b.textContent = $('#say').textContent; if (d.textContent !== $('#hear').textContent) d.textContent = $('#hear').textContent; } // on a phone the text is out of sight while a finger holds the lever
  }

  // --- checklist: ticks itself off; a click on a line shows the switch it means ---
  let rows = [], did = {}, listOpen = store.get('list', innerWidth >= 1024), dark = 0;
  const flash = list => { const go = list.filter(Boolean); go.forEach(e => { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); }); const e = go[0]; if (e) { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: 'center', behavior: view && view.still ? 'auto' : 'smooth' }); } clearTimeout(dark); dark = setTimeout(() => document.querySelectorAll('.flash').forEach(x => x.classList.remove('flash')), 1400); };
  function checklist() {
    const L = $('#lines'); L.replaceChildren(); did = {}; rows = [...P.steps, ...P.then].map((q, k) => {
      const li = el('li'), b = el('button', 'check' + (k >= P.steps.length ? ' later' : '')), t = el('span', 'what', q.do), v = el('span', 'now'), bar = el('i'); b.type = 'button'; b.append(el('span', 'box'), t, v, bar); const why = [[el('div', 'why'), q.how], [el('div', 'why alt'), q.oops]].filter(x => x[1]); for (const [box, words] of why) box.replaceChildren(...words.map((t, i) => rich(i ? '' : 'do', t))); li.append(b, ...why.map(x => x[0])); if (k === P.steps.length) L.append(el('li', 'part', 'When they run'.replace('they run', P.count > 1 ? 'they run' : 'it runs'))); L.append(li);
      b.addEventListener('click', () => { unfold(listOpen && li.classList.contains('open') ? -1 : k); flash(q.act ? [$('#takeoff'), $('#flyby')] : [...(q.main ? mains().map(c => refs[c].el) : []), ...(q.c || []).map(c => refs[c].el)]); }); return { q, li, b, v, bar, k };
    }); $('#byitself').textContent = `Or press “${P.auto}” and watch.`; unfold(0); openList(listOpen);
  }
  // *name* becomes bold, |on the left| is left out where everything stands below each other
  const rich = (cls, t) => { const p = el('p', cls); tie(t).split('|').forEach((part, k) => { const to = k % 2 ? el('span', 'where') : p; part.split('*').forEach((x, i) => to.append(i % 2 ? el('b', '', x) : x)); if (k % 2) p.append(to); }); return p; };
  const unfold = k => rows.forEach(r => { r.li.classList.toggle('open', r.k === k); r.b.setAttribute('aria-expanded', r.k === k); });
  const openList = on => { listOpen = on; $('#todo').classList.toggle('shut', !on); $('#fold').setAttribute('aria-expanded', on); $('#fold').firstChild.textContent = on ? 'Hide ' : matchMedia('(max-width: 1099px)').matches ? 'Show all ' : 'Checklist '; layout(); };
  function tickOff() {
    const run = running(), first = ending ? null : step(); $('#byitself').hidden = run || !!auto || ending; if (!alive() && !ending) did = {}; if (trip) did.act = true; let next = run && !first && !ending;
    for (const r of rows) {
      const q = r.q, later = r.k >= P.steps.length; if (later && run && q.done && q.done(s)) did[r.k] = true; const done = q.end ? ending && !q.c.some(c => ui[c]) : later ? !!(q.act ? did.act : did[r.k]) : ending || !!q.done(s, ui); let now = q.end && ending ? true : later ? next && !done : q === first; if (later && now) next = false; if (trip) now = false;
      const wait = now && !later && q.ready && !q.ready(s, ui), oops = !!(now && q.oops && q.ready(s, ui)), cls = `${done ? 'done ' : ''}${now ? 'now ' : ''}${wait ? 'wait' : ''}`; if (r.cls !== cls) { r.cls = cls; for (const c of ['done', 'now', 'wait']) r.b.classList.toggle(c, cls.includes(c)); r.b.setAttribute('aria-label', q.do + (done ? ', done' : now ? ', next' : '')); if (now && r.was !== true) { unfold(r.k); if (listOpen && !matchMedia('(max-width: 1099px)').matches) r.li.scrollIntoView({ block: 'nearest' }); } r.was = now; }
      if (r.oops !== oops) r.li.classList.toggle('oops', r.oops = oops);
      const text = now && q.now ? q.now(s) : ''; if (r.text !== text) r.v.textContent = r.text = text; r.bar.style.transform = `scaleX(${wait && q.bar ? clamp(q.bar(s), 0, 1).toFixed(3) : 0})`;
    }
  }

  // --- flights ---
  // speed and height of the fly-by, kept for every aircraft; null = the way it was built
  const kmh = v => (v >= 1000 ? '1,' + String(v % 1000).padStart(3, '0') : v) + ' km/h', low = () => Math.max(15, Math.round(P.pass[1] / 2)), passing = () => { const v = store.get('pass.' + id, null); return v && (v[0] !== P.pass[0] || v[1] !== P.pass[1]) ? v : null; };
  const metres = x => { const h = low() * Math.pow(500 / low(), x / 100); return h < 50 ? Math.round(h) : h < 200 ? Math.round(h / 5) * 5 : Math.round(h / 10) * 10; };
  const showPass = () => { const v = passing() || P.pass, V = $('#passv'), H = $('#passh'); V.min = P.pass[2]; V.max = P.pass[3]; V.value = v[0]; H.value = Math.log(v[1] / low()) / Math.log(500 / low()) * 100; $('#passvt').textContent = kmh(v[0]); $('#passht').textContent = v[1] + ' m'; $('#passing').textContent = `${kmh(v[0])}, ${v[1]} m`; $('#passback').disabled = !passing(); };
  const setPass = (k, x) => { const v = (passing() || P.pass).slice(0, 2); v[k] = x; store.set('pass.' + id, v); showPass(); };
  const fly = async what => {
    const boom = what === 'boom', kind = boom ? 'fly' : what; if (!s || trip || boom && !P.boom) return; if (!running()) { note(kind === 'fly' ? 'It has to run before it can fly. Start the engines first.' : 'Start the engines first.'); click('knob'); return; } stopAuto(); if (ui.reverse) press('reverse', 0, 'self'); (P.flight || []).forEach(c => { if (!ui[c]) press(c, 1, 'self'); }); // switches nobody flies without
    trip = { kind, back: home || P.view, lever: main(), t: 0, went: false, brake: ui.brake, boom }; const own = kind === 'fly' && !boom && passing(), power = kind !== 'fly' ? 1 : own ? Math.max(P.speed, Math.min(0.95, P.speed + (own[0] / P.pass[0] - 1) * 1.4)) : P.speed; trip.own = own;
    if (kind === 'fly') glide(power, 1.4); else { send(['view', 'runway']); glide(power, 3.2); trip.wait = 4.6; }
    document.body.classList.add('away'); flights();
  };
  const land = () => { if (!trip) return; const t = trip; trip = null; hold = null; lever(mains()[0], Math.min(t.lever, P.gate || 1), 'auto'); if (t.brake !== ui.brake) press('brake', t.brake, 'self'); send(['reset', 1], ['view', t.back]); document.body.classList.remove('away'); flights(); };
  const flights = () => { moved = performance.now(); $('#takeoff').hidden = $('#flyby').hidden = $('#passing').hidden = !!trip; $('#boom').hidden = !!trip || !P.boom; $('#return').hidden = !trip; $('#auto').hidden = !!trip; if (P.map) P.map.way.length = 0; };
  const travel = dt => {
    if (!trip) return; trip.t += dt; if (trip.kind === 'fly') { if (!trip.sent && trip.t > 1.5) { trip.sent = true; const h = trip.own ? trip.own[1] : P.pass[1], side = seeing() ? { side: FlightScene.beside(h) } : null; send(['flyby', trip.boom ? { boom: 1 } : trip.own ? Object.assign({ speed: trip.own[0] / 3.6, height: h }, side) : side || 1]); } if (s.fly > 0.9 && !trip.eased) { trip.eased = true; glide(Math.min(trip.lever, P.gate || 1), 0.5); } // power back while it is still far away
      if (s.fly !== null) trip.went = true; else if (trip.went) land(); else if (trip.t > 6) land(); }
    else { if (trip.wait && (trip.wait -= dt) <= 0) { trip.wait = 0; if (ui.brake) press('brake', 0, 'self'); send(['takeoff', 1]); } if (s.place[0] > 3600) land(); }
  };

  // --- the night view: from the first metre of a flight until you are back at the stand ---
  const seeing = () => !!(flight && !flight.dead && Hulls[id]);
  const watch = () => {
    const on = !!(trip && s && seeing() && (s.path || s.view === 'runway' && !(s.leaving && trip.went))); if (on !== flying) { flying = on; wake = 0; document.body.classList.toggle('flying', on); $('#hud').setAttribute('aria-hidden', !on); if (!on) document.body.classList.remove('awake'); }
    if (!on) return; const v = kmh(s.path ? trip.boom ? Math.round(s.path.speed * 0.36) * 10 : (trip.own || P.pass)[0] : Math.round(s.speed * 3.6)), h = `${Math.round(s.place[2])} m high`; if ($('#hudspeed').textContent !== v) $('#hudspeed').textContent = v; if ($('#hudheight').textContent !== h) $('#hudheight').textContent = h; if ($('#hudsay').textContent !== $('#say').textContent) $('#hudsay').textContent = $('#say').textContent;
  };
  const stir = e => { if (!flying) return; if (e.type === 'pointermove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 3) return; if (e.target.closest && e.target.closest('#hud')) return; wake = performance.now() + 2600; document.body.classList.add('awake'); };
  const turning_ = () => { $('#follow').textContent = follow ? 'Sound: turns with you' : 'Sound: fixed'; };

  // --- aircraft from above ---
  const mirror = pts => [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [x, -y])], path = pts => 'M' + pts.map(([x, y]) => `${y.toFixed(2)} ${(-x).toFixed(2)}`).join('L') + 'Z';
  function plane(small) {
    const g = svg('g', { class: 'craft' }), parts = { g }; if (P.wing) parts.wings = [1, -1].map(k => { const w = svg('path', { d: path(P.wing.pts.map(([x, y]) => [x, y * k])), class: 'hull' }); g.append(w); return w; });
    parts.flames = P.pods.map(p => { const f = svg('path', { class: 'flame' }); g.append(f); return f; }); g.append(svg('path', { d: path(mirror(P.body)), class: 'hull' }));
    parts.pods = P.pods.map((p, k) => { const r = svg('rect', { x: p.y - p.w / 2, y: -p.x, width: p.w, height: p.l, rx: p.w * 0.35, class: 'pod' }); if (!small) { r.append(svg('title', {}, 'Engine ' + (k + 1))); r.addEventListener('click', () => pick(k)); } g.append(r); return r; });
    if (P.prop) { parts.prop = svg('line', { x1: -P.prop[1], x2: P.prop[1], y1: -P.prop[0], y2: -P.prop[0], class: 'prop' }); g.append(parts.prop); } return parts;
  }
  const paint = (q, e) => { // engines glow, flames grow, wings swing
    q.pods.forEach((r, k) => { const x = e[k], h = x.rpm !== undefined ? (x.running ? 0.35 + 0.5 * clamp((x.boost + 8) / 23, 0, 1) : 0) : x.lit ? 0.3 + 0.7 * clamp(x.n1 / 100, 0, 1) : 0; r.style.fillOpacity = h.toFixed(2); const f = q.flames[k], p = P.pods[k], l = x.ab ? x.ab * p.l * 1.3 : 0; f.setAttribute('d', l > 0.2 ? `M${p.y - p.w * 0.4} ${p.l - p.x}L${p.y} ${p.l - p.x + l * (0.94 + Math.random() * 0.12)}L${p.y + p.w * 0.4} ${p.l - p.x}Z` : ''); });
    if (q.wings) q.wings.forEach((w, k) => { const a = mix(P.wing.from, P.wing.to, s.sweep) * (k ? -1 : 1); w.setAttribute('transform', `rotate(${a.toFixed(1)} ${P.wing.pivot[1] * (k ? -1 : 1)} ${-P.wing.pivot[0]})`); }); if (q.prop) q.prop.style.opacity = e[0].rpm > 200 ? 0.55 : 1;
  };
  function sketch() {
    const box = $('#plan'), [top, bot, side] = P.box; box.setAttribute('viewBox', `${-side} ${-top} ${side * 2} ${top - bot}`); box.style.setProperty('--u', (side * 2 / 250).toFixed(4)); box.replaceChildren(); const q = plane(); box.append(q.g); P.sketch = q; const r = side * 0.075, dots = P.dots = {};
    for (const [k, name, [x, y]] of P.views) { const g = svg('g', { class: 'ear', transform: `translate(${y} ${-x})` }, svg('circle', { r: r * 2, class: 'hit' }), svg('circle', { r, class: 'ring' }), svg('circle', { r: r * 0.45, class: 'core' }), svg('title', {}, name)); g.addEventListener('click', () => listen(k)); box.append(g); dots[k] = g; }
    const V = $('#views'); V.replaceChildren(); P.viewButtons = {}; for (const [k, name] of P.views) { const b = el('button', 'chip', name); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', () => listen(k)); V.append(b); P.viewButtons[k] = b; }
    const m = $('#map'); m.replaceChildren(); const road = svg('g', { class: 'road' }), mini = plane(true), trail = svg('polyline', { class: 'trail' }); m.append(...[36, 72, 108].map(r => svg('circle', { r, class: 'far' })), road, trail, mini.g, svg('g', { class: 'you' }, svg('circle', { r: 5, class: 'ring' }), svg('circle', { r: 2.2, class: 'core' }))); P.map = { road, mini, trail, way: [] };
  }
  const listen = k => { if (trip) return; click('knob'); send(['view', k]); };
  const nextView = d => { if (!s || trip) return; const a = P.views.map(v => v[0]); listen(a[(a.indexOf(s.view) + d + a.length) % a.length]); };
  function map() { // you in the middle, the aircraft on its way
    if (!trip) return; const M = P.map, [x, y, z] = s.place, at = trip.kind === 'fly' ? [0, 0] : P.away.runway, X = x - at[0], Y = y - at[1], far = trip.kind === 'fly' ? (trip.own ? Math.max(P.away.reach, trip.own[1] * 3.2) : P.away.reach) : Math.max(at[0] * 1.05, Math.min(2600, X)), k = 140 / far;
    const size = P.away.size, w = M.way, n = w.length;
    if (!n || Math.hypot(X - w[n - 1][0], Y - w[n - 1][1]) > far / 60) w.push([X, Y]); M.trail.setAttribute('points', w.map(([a, b]) => `${(-b * k).toFixed(1)},${(-a * k).toFixed(1)}`).join(' ')); const turn = trip.kind === 'fly' ? P.away.turn : 0; M.mini.g.setAttribute('transform', `translate(${(-Y * k).toFixed(2)} ${(-X * k).toFixed(2)}) rotate(${(turn * 57.3).toFixed(1)}) scale(${size})`); paint(M.mini, s.engines);
    M.road.replaceChildren(...(trip.kind === 'fly' || P.off ? [] /* what rises straight up needs no runway */ : [svg('rect', { x: at[1] * k - 7, y: -160, width: 14, height: 320 }), svg('line', { x1: at[1] * k, x2: at[1] * k, y1: -160, y2: 160 })])); $('#speed').textContent = `${Math.round(s.speed * 3.6)} km/h`; $('#height').textContent = `${Math.round(z)} m high`;
  }

  // --- gauges ---
  const arc = (r, a, b) => { const p = t => [r * Math.sin(t), -r * Math.cos(t)], [x0, y0] = p(a), [x1, y1] = p(b); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; }, A0 = -2.2, A1 = 2.2;
  function gauges() {
    const G = $('#gauges'); G.replaceChildren(); P.gauge = []; G.style.setProperty('--n', P.count); G.style.setProperty('--half', Math.ceil(P.count / 2)); G.classList.toggle('single', P.count === 1); $('#app').classList.toggle('many', P.count > 4);
    for (let k = 0; k < P.count; k++) {
      const col = el('button', 'engine'); col.type = 'button'; col.title = 'Show engine ' + (k + 1); col.addEventListener('click', () => pick(k)); const d = P.dials[0], big = svg('svg', { viewBox: '-50 -50 100 84', class: 'dial' }), bar = svg('path', { d: arc(42, A0, A1), class: 'bar' }), len = 42 * (A1 - A0), needle = svg('line', { x1: 0, y1: -33, x2: 0, y2: -47, class: 'needle' }), num = svg('text', { y: 8, class: 'num' });
      bar.style.strokeDasharray = `0 ${len}`; big.append(svg('path', { d: arc(42, A0, A1), class: 'track' })); if (d[4]) { const t = mix(A0, A1, d[4] / d[2]); big.append(svg('path', { d: arc(47, t, A1), class: 'red' })); } big.append(bar, needle, num, svg('text', { y: 27, class: 'unit' }, d[0] + (d[3] ? ', ' + d[3].trim() : ''))); if (P.count > 1) col.append(el('span', 'which', 'Engine ' + (k + 1))); col.append(big);
      const rows = P.dials.slice(1).map(q => { const r = el('span', 'row'), v = el('b'), t = el('i'), f = el('em'); t.append(f); r.append(el('span', '', q[0]), v, t); col.append(r); return [q, v, f]; }); G.append(col); P.gauge.push({ col, bar, needle, num, len, rows, d });
    }
  }
  const read = e => P.gauge.forEach((g, k) => {
    const x = e[k], v = x[g.d[1]], t = clamp(v / g.d[2], 0, 1); g.bar.style.strokeDasharray = `${(t * g.len).toFixed(1)} ${g.len}`; g.needle.setAttribute('transform', `rotate(${(mix(A0, A1, t) * 57.296).toFixed(1)})`); const n = Math.abs(v) > 200 ? Math.round(v / 10) * 10 : Math.round(v); if (g.n !== n) g.num.textContent = g.n = n;
    for (const [q, b, f] of g.rows) { const w = x[q[1]], lo = q[5] || 0, m = (q[1] === 'boost' && w > 0 ? '+' : '') + (Math.abs(w) < 10 && q[1] === 'boost' ? w.toFixed(1) : Math.round(w)) + q[3]; if (b.textContent !== m) b.textContent = m; f.style.transform = `scaleX(${clamp((w - lo) / (q[2] - lo), 0, 1).toFixed(3)})`; f.classList.toggle('hot', q[1] === 'egt' && w > q[2] * 0.93); }
    g.col.classList.toggle('lit', !!(x.lit || x.running));
  });
  const pick = k => { if (!P || k >= P.count) return; picked = k; P.gauge.forEach((g, i) => g.col.classList.toggle('picked', i === k)); P.sketch.pods.forEach((r, i) => r.classList.toggle('picked', i === k)); $('#which').textContent = P.count > 1 ? `Engine ${k + 1}, ${P.sides[k]}` : ''; };

  // --- panel ---
  function item(it) {
    const b = el('button', 'sw ' + it.kind); b.type = 'button'; b.append(el('span', 'lamp'), el('span', 'body'), el('span', 'label', it.label)); if (it.tip) b.title = it.tip; const sw = it.kind !== 'pump' && !(it.kind === 'push' && !it.hold); if (sw) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', 'false'); }
    b.addEventListener('click', () => press(it.c)); refs[it.c] = Object.assign({}, it, { el: b, sw }); ui[it.c] = false; if (it.on) { ui[it.c] = true; show(it.c); } return b;
  }
  function stick(L) {
    const w = el('div', 'lever' + (L.main ? ' main' : '')), t = el('div', 'slot'), k = el('div', 'knob'), f = el('div', 'fill'); t.append(f, k); w.append(t, el('span', 'label', L.label)); k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', L.main && P.count > 1 ? 'Engine ' + L.label + ' lever' : L.label); k.setAttribute('aria-valuemin', 0); k.setAttribute('aria-valuemax', 100);
    if (L.main && P.gate) { const g = el('div', 'gate'); g.style.setProperty('--at', P.gate); t.append(g); }
    const R = refs[L.c] = Object.assign({}, L, { el: w, set: v => { w.style.setProperty('--v', L.down ? 1 - v : v); k.setAttribute('aria-valuenow', Math.round(v * 100)); w.classList.toggle('ab', !!(L.main && P.gate && v > P.gate + 0.02)); } });
    let grab = null; const at = e => { const r = t.getBoundingClientRect(), y = clamp(1 - (e.clientY - r.top - 14) / (r.height - 28), 0, 1); return L.down ? 1 - y : y; };
    t.addEventListener('pointerdown', e => { e.preventDefault(); k.focus({ preventScroll: true }); hold = null; t.setPointerCapture(e.pointerId); document.body.classList.add('pulling'); for (const n of ['pointerup', 'pointercancel']) t.addEventListener(n, () => document.body.classList.remove('pulling'), { once: true }); const v = at(e); grab = Math.abs(v - ui[L.c]) < 0.12 ? ui[L.c] - v : 0; lever(L.c, v + grab, e.shiftKey ? 'one' : 'user'); if (L.main && /\d/.test(L.c)) pick(+L.c.slice(-1) - 1); });
    t.addEventListener('pointermove', e => { if (grab === null) return; let v = at(e) + grab; if (L.main && P.gate && Math.abs(v - P.gate) < 0.022) v = P.gate; lever(L.c, v, e.shiftKey ? 'one' : 'user'); }); for (const n of ['pointerup', 'pointercancel']) t.addEventListener(n, () => { grab = null; });
    k.addEventListener('keydown', e => { const d = { ArrowUp: 0.04, ArrowRight: 0.04, ArrowDown: -0.04, ArrowLeft: -0.04, PageUp: 0.2, PageDown: -0.2 }[e.key]; if (d === undefined && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); e.stopPropagation(); let v = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : ui[L.c] + (L.down ? -d : d) * (L.stops ? 6 : 1); lever(L.c, v, e.shiftKey ? 'one' : 'user'); });
    ui[L.c] = L.at || 0; R.set(ui[L.c]); return w;
  }
  const scale = (marks, down) => { const m = el('div', 'marks'); for (const [v, t] of marks) { const q = el('span', '', t); q.style.setProperty('--at', down ? 1 - v : v); m.append(q); } return m; };
  function panel() {
    const box = $('#switches'), Q = $('#levers'); box.replaceChildren(); Q.replaceChildren();
    for (const g of P.groups) { const f = el('fieldset', 'group'), r = el('div', 'items'); f.append(el('legend', '', g.title), r); g.items.forEach(i => r.append(item(i))); box.append(f); }
    const m = el('div', 'quadrant'); m.append(scale(P.marks)); P.levers.filter(l => l.main).forEach(l => m.append(stick(l))); Q.append(m); for (const l of P.levers.filter(l => !l.main)) { const o = el('div', 'quadrant'); o.append(scale(l.marks, l.down), stick(l)); Q.append(o); }
    if (P.side.length) { const d = el('div', 'extra'); P.side.forEach(i => d.append(item(i))); Q.append(d); }
  }

  // --- aircraft change ---
  function load(k) {
    if (!Planes[k]) return; if (trip) { trip = null; document.body.classList.remove('away'); } auto = hold = null; P = Planes[k]; id = k; s = null; refs = {}; ui = {}; guide.h = ''; noteUntil = 0; lastSay = ''; ending = false; home = P.view; seen.view = seen.run = ''; store.set('plane', k);
    $('#name').textContent = P.name; $('#engine').textContent = P.engine; $('#fact').textContent = tie(P.fact); panel(); sketch(); gauges(); checklist(); pick(P.pick); label(); flights(); if (view) view.load(k); document.title = 'Spool up';
    const set = []; for (const c in refs) if (refs[c].sw || refs[c].set) set.push([c, refs[c].set ? ui[c] : ui[c] ? 1 : 0]); if (P.preset) set.push(...P.preset); set.push(['follow', follow && seeing() ? 1 : 0]); if (seeing()) flight.load(k, P.away.runway); if (P.gate) for (let n = 1; n <= P.count; n++) set.push(['reheat' + n, 0]); if (out) out.send({ plane: k, view: P.view, set });
    document.querySelectorAll('.card').forEach(c => c.classList.toggle('here', c.dataset.id === k)); $('#say').textContent = ''; $('#hear').textContent = ''; showPass(); layout();
  }

  // --- sound ---
  const heard = m => { if (m.state && m.id === id && P) { const dt = s ? clamp(m.state.t - s.t, 0, 0.2) : 0; s = m.state; if (seeing()) flight.hear(s, performance.now() / 1000); tick(dt); } else if (m.trouble) note('The sound stumbled and was restarted.'); else if (m.dead) { $('#route').textContent = 'The sound stopped. Press "Reconnect".'; $('#nosound').hidden = false; $('#nosound').textContent = 'The sound stopped. Open "Sound" and press "Reconnect".'; } };
  const levels = () => send(['volume', loud()], ['sub', out && out.mode === '5.1' ? Math.pow(10, sub / 20) : 1], ['small', small ? 1 : 0]);
  async function connect() {
    // opening can take a while; if it was asked for again meanwhile, only the newest one counts
    const me = ++turn; if (out) { unwatch(); out.close(); out = null; } s = null; $('#route').textContent = $('#say').textContent = 'Waking up the speakers.'; let o, why = '';
    try { o = quiet ? Output.silent(heard) : await Output.open(mode, heard); } catch (e) { why = e.message; if (me === turn) o = Output.silent(heard); }
    if (me !== turn) { if (o) o.close(); return false; } out = o; $('#nosound').hidden = !why; if (why) $('#nosound').textContent = `No sound: ${why}. Everything else still works.`;
    levels(); unwatch = out.ctx ? Output.watch(out, () => { note('The speakers changed, reconnecting.'); reconnect(); }) : () => {}; about(); return true;
  }
  // a new connection builds the aircraft anew; if it was running, it goes on at the same place with the same levers and switches
  let kept = null; const memory = () => { if (!s || !running()) return null; const q = Object.assign({}, ui); if (trip) for (const c of mains()) q[c] = trip.lever; return { k: id, view: trip ? trip.back : s.view, ui: q }; };
  function resume(m) {
    skip(); for (const c in refs) { const it = refs[c], v = m.ui[c]; if (v === undefined) continue; if (it.set) lever(c, v, 'one'); else if (it.sw && it.kind !== 'push' && c !== 'reverse' && c !== 'boost' && !!v !== !!ui[c]) press(c, v ? 1 : 0, 'self'); }
    send(['view', m.view]);
  }
  async function reconnect() { kept = memory() || kept; hot = hot || !!running(); if (!await connect()) return; const again = hot, k = id, m = kept; hot = false; kept = null; load(k); if (again) setTimeout(() => { if (k === id) m && m.k === k ? resume(m) : skip(); }, 300); }
  // stereo and headphones use the same two channels: the running aircraft just mixes differently
  const other = () => { const real = out && out.ctx && Output.meant(mode, out.max); if (real && real !== '5.1' && out.mode !== '5.1') { out.mode = real; send(['format', real]); about(); } else reconnect(); };
  const about = () => {
    const real = { '5.1': '5.1 surround', stereo: 'Stereo', headphones: 'Headphones', silent: 'Silent' }[out.mode]; $('#mode').textContent = real; $('#route').textContent = out.ctx ? `Playing ${real.toLowerCase()} at ${out.ctx.sampleRate / 1000} kHz. Your device offers ${out.max} channels.` + (out.max < 6 ? ' For 5.1, Windows has to know your speakers as 5.1.' : '') : 'No sound device in use.'; $('#route').title = out.kind;
    document.querySelectorAll('[name=out]').forEach(r => { r.checked = r.value === mode; }); $('#subrow').hidden = out.mode !== '5.1'; $('#smallrow').hidden = out.mode !== 'stereo'; $('#speakers').classList.toggle('two', out.mode !== '5.1');
  };

  // --- hangar ---
  function hangar() {
    const L = $('#cards'), shelves = [...Hangar.map(([t, list]) => [t, list.filter(p => Planes[p[0]])]), ...Hangar.map(([t, list]) => [t + ', still to come', list.filter(p => !Planes[p[0]])])]; for (const [title, list] of shelves) { if (!list.length) continue; L.append(el('h3', '', title)); const g = el('div', 'cards'); for (const [k, name, eng] of list) { const on = !!Planes[k], c = el(on ? 'button' : 'div', 'card' + (on ? ' ready' : '')); c.dataset.id = k; if (on) c.type = 'button'; const i = el('img'); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.width = 320; i.height = 200; i.src = Photos[k][0]; c.append(i, el('b', '', name), el('span', '', eng)); if (on) { c.addEventListener('click', () => { close(); if (k !== id) { hot = false; load(k); } }); } g.append(c); } L.append(g); }
    const C = $('#credits'); for (const [, list] of Hangar) for (const [k, name] of list) { const [, who, lic, url] = Photos[k], p = el('span'), a = el('a', '', name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; const b = el('a', '', lic); b.target = '_blank'; b.rel = 'license noopener'; const cc = lic.match(/^CC (BY(?:-SA)?) (\d\.\d)( de)?$/);
      b.href = cc ? `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/${cc[3] ? 'de/' : ''}` : { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/', 'OGL v1.0': 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/1/' }[lic] || url;
      p.append(a, ` by ${who}, `, b, '. '); C.append(p); }
  }
  const dialogs = ['hangar', 'sound', 'pass', 'keys'], open = d => { const D = $('#' + d); if (D.open) return close(); close(); D.showModal(); if (d === 'hangar') { (D.querySelector('.here') || D.querySelector('.ready')).focus({ preventScroll: true }); D.scrollTop = 0; } }, close = () => dialogs.forEach(d => { const D = $('#' + d); if (D.open) D.close(); });

  // --- where the engine may be drawn: between the columns, above the panel ---
  function layout() {
    if (!view) return; const c = $('#stage').getBoundingClientRect(), r = $('#hole').getBoundingClientRect(); view.free = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
  }

  const meters = () => { const m = s.meter; document.querySelectorAll('#speakers i').forEach((b, k) => { const v = m[k], t = v > 1e-5 ? clamp((20 * Math.log10(v) + 58) / 50, 0, 1) : 0; b.style.setProperty('--l', (muted ? 0 : t).toFixed(3)); }); };
  const seen = {};
  function tick(dt) { // about 30 times a second, driven by the sound
    if (!trip && s.fly === null && P.viewButtons[s.view]) home = s.view; if (ending) { rest = turning() ? 0 : rest + dt; if (rest > 9) ending = false; } s.sweeping = P.wing && Math.abs((ui.sweep || 0) - s.sweep) > 0.004; slide(dt); travel(dt); watch(); guide(dt); tickOff(); read(s.engines); if (trip) map(); else paint(P.sketch, s.engines); meters();
    $('#slow').textContent = view && P.count === 1 && view.slower > 1.6 && s.engines[0].rpm > 100 ? `Drawn ${Math.round(view.slower)} times slower than it runs` : '';
    const on = s.fly !== null ? 'flyby' : s.view; if (seen.view !== on + id) { seen.view = on + id; for (const k in P.dots) { P.dots[k].classList.toggle('on', k === on); P.viewButtons[k].setAttribute('aria-checked', k === on); } }
    const run = [running(), id, !!auto].join(); if (seen.run !== run) { seen.run = run; label(); } document.body.classList.toggle('running', !!alive());
  }
  let last = 0; const loop = now => { const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (flying) { if (wake && now > wake && !document.querySelector('.panel:hover')) { wake = 0; document.body.classList.remove('awake'); } try { flight.frame(dt, performance.now() / 1000, out ? (out.late || 0.03) + (out.ctx && out.ctx.outputLatency || 0) : 0); } catch (e) { flight.dead = true; console.error('night view: ' + e.message); } } else if (view) view.frame(dt, s ? s.engines[picked] : null); requestAnimationFrame(loop); };

  const quieter = d => { volume = clamp(volume + d, 0, 1); muted = false; $('#volume').value = volume; store.set('volume', volume); mute(); }, mute = () => { $('#mute').setAttribute('aria-pressed', muted); $('#mute').textContent = muted ? 'Muted' : 'Mute'; levels(); };
  function keys(e) {
    if (!P || !out || e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key.toLowerCase(), box = dialogs.some(d => $('#' + d).open), typing = /^(input|select|textarea)$/i.test(e.target.tagName) && !(e.target.type === 'range' && !/^(arrow|page|home|end)/.test(k));
    if (k === 'c' || k === 'h' || k === '?') { if (!e.repeat) open(k === 'c' ? 'hangar' : 'keys'); return; } if (box || typing) return; const again = e.repeat;
    const go = { ' ': () => !again && (trip ? land() : auto ? stopAuto() : startAuto()), arrowup: () => lever(mains()[0], main() + 0.025, 'user'), arrowdown: () => lever(mains()[0], main() - 0.025, 'user'), pageup: () => glide(1, 0.5), pagedown: () => glide(0, 0.5), v: () => !again && nextView(e.shiftKey ? -1 : 1), f: () => !again && (trip ? land() : fly('fly')), t: () => !again && (trip ? land() : fly('take')), x: () => !again && (trip ? land() : fly('boom')), m: () => { if (!again) { muted = !muted; mute(); } }, s: () => !again && !trip && !running() && skip(), l: () => { if (!again) { openList(!listOpen); store.set('list', listOpen); } }, r: () => !again && refs.reverse && press('reverse'), b: () => !again && refs.brake && press('brake'), p: () => !again && refs.prime && press('prime') }[k];
    if (go) { if (k === ' ' && e.target.closest && e.target.closest('button,a')) return; e.preventDefault(); go(); return; } if (/^[1-9]$/.test(k)) pick(+k - 1);
  }

  async function begin() {
    $('#app').inert = false; $('#gate').classList.add('gone'); setTimeout(() => { $('#gate').hidden = true; }, 700); document.body.classList.add('live'); if (!await connect()) return; load(id); $('#auto').focus({ preventScroll: true });
  }
  function init() {
    try { view = new EngineView($('#stage')); } catch (e) { $('#nogl').hidden = false; $('#nogl').textContent = e.message + '. You can still start and hear the engines.'; }
    if (view) view.back = () => { if (!alive()) return location.reload(); $('#nogl').hidden = false; $('#nogl').textContent = 'The drawing got lost. Reload the page to get it back.'; };
    try { if (Object.keys(Hulls).length) flight = new FlightScene($('#sky')); } catch { flight = null; } // without it the flights look as they always did
    turning_(); $('#follow').addEventListener('click', () => { follow = !follow; store.set('follow', follow); turning_(); send(['follow', follow ? 1 : 0]); }); $('#hudback').addEventListener('click', () => { click('button'); land(); }); for (const n of ['pointermove', 'pointerdown', 'wheel']) addEventListener(n, stir, { passive: true });
    $('#app').inert = true; const calm = f => () => { if (performance.now() - moved > 350) f(); }; // the second half of a double click must not hit the button that has just taken its place
    hangar(); const want = location.hash.split(/[^a-z0-9]+/).find(k => k && Object.hasOwn(Planes, k)); load(want ? want : store.get('plane', 'b1b') in Planes ? store.get('plane', 'b1b') : 'b1b');
    $('#power').addEventListener('click', begin); addEventListener('keydown', e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ') && !$('#gate').classList.contains('gone')) { e.preventDefault(); begin(); } }); $('#auto').addEventListener('click', calm(() => auto ? stopAuto() : startAuto())); $('#skip').addEventListener('click', () => { click('button'); skip(); }); $('#takeoff').addEventListener('click', calm(() => { click('button'); fly('take'); })); $('#flyby').addEventListener('click', calm(() => { click('button'); fly('fly'); })); $('#boom').addEventListener('click', calm(() => { click('button'); fly('boom'); })); $('#return').addEventListener('click', calm(() => { click('button'); land(); })); $('#fold').addEventListener('click', () => { openList(!listOpen); store.set('list', listOpen); });
    for (const d of dialogs) { document.querySelectorAll(`[data-open=${d}]`).forEach(b => b.addEventListener('click', calm(() => open(d)))); $('#' + d).addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); if (e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close(); }); } document.querySelectorAll('.shut').forEach(b => b.addEventListener('click', close));
    $('#volume').value = volume; $('#volume').addEventListener('input', e => { volume = +e.target.value; muted = false; store.set('volume', volume); mute(); }); $('#mute').addEventListener('click', () => { muted = !muted; mute(); }); $('#sub').value = sub; const db = () => { $('#subdb').textContent = (sub > 0 ? '+' : '') + sub + ' dB'; }; db(); $('#small').checked = small; $('#small').addEventListener('change', e => { small = e.target.checked; store.set('small', small); levels(); }); $('#sub').addEventListener('input', e => { sub = +e.target.value; store.set('sub', sub); db(); levels(); });
    document.querySelectorAll('[name=out]').forEach(r => r.addEventListener('change', () => { mode = r.value; store.set('mode', mode); other(); })); $('#again').addEventListener('click', reconnect);
    $('#test').addEventListener('click', async e => { if (!out || !out.ctx) return; const b = e.currentTarget; b.disabled = true; send(['volume', 0]); const name = { L: 'Front left', C: 'Centre', R: 'Front right', SR: 'Rear right', SL: 'Rear left', LFE: 'Subwoofer' }; try { await Output.speakerTest(out, n => { b.textContent = n ? name[n] : 'Test speakers'; document.querySelectorAll('#speakers i').forEach(i => i.classList.toggle('now', i.dataset.n === n)); }); } finally { b.disabled = false; levels(); } });
    // after a mouse click the keys belong to the engines again
    $('#app').addEventListener('click', e => { const a = document.activeElement; if (e.detail && a && $('#app').contains(a) && a.getAttribute('role') !== 'slider') a.blur(); }, true); $('#volume').addEventListener('pointerup', e => e.target.blur());
    $('#passv').addEventListener('input', e => setPass(0, +e.target.value)); $('#passh').addEventListener('input', e => setPass(1, metres(+e.target.value))); $('#passback').addEventListener('click', () => { store.set('pass.' + id, null); showPass(); }); $('#passgo').addEventListener('click', () => { close(); fly('fly'); });
    addEventListener('keydown', keys); addEventListener('resize', layout); new ResizeObserver(layout).observe($('#hole')); document.fonts?.ready.then(layout); layout(); requestAnimationFrame(loop);
    if (quiet) window.SpoolUp = { get s() { return s; }, get ui() { return ui; }, get view() { return view; }, get trip() { return trip; }, get flight() { return flight; }, get flying() { return flying; }, get ending() { return ending; }, press, lever, fly, land, load, begin, startAuto, skip, glide, send };
  }
  init();
})();
