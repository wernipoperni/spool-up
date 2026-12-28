"""Starts one aircraft like a visitor: clicks with a real mouse on whatever the page highlights next, until the checklist is done. Silent, headless.

  python tools/byhand.py f14 out_folder

Prints when each step was done and with which clicks, says where it got stuck, and leaves a picture in phone size in the folder.
"""
import sys, time
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
import tryout as T
k, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
NOW = "[...document.querySelectorAll('.check.now .what')].map(x=>x.textContent).join('|')"
NEXT = "(()=>{const e=[...document.querySelectorAll('button.sw.next')][0];if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return [x,y,!!h&&e.contains(h),e.querySelector('.label').textContent]})()"
LEVER = "(()=>{const l=(Planes[SpoolUp.id||document.querySelector('.card.here').dataset.id].levers||[]).find(l=>!l.main&&[...document.querySelectorAll('.lever.next')].some(e=>e.textContent.includes(l.label)));return l?l.c:null})()"
with T.Page(k) as b:
    b.js("document.querySelector('#power').click()"); b.until("window.SpoolUp && SpoolUp.s"); time.sleep(1)
    n, t0, last, missed, seen, t = b.js(f"Planes['{k}'].steps.length"), b.js("SpoolUp.s.t"), None, 0, None, 0
    done = lambda: b.js(f"Planes['{k}'].steps.map(q=>!!q.done(SpoolUp.s,SpoolUp.ui))"); clicks = []; quiet = 0
    while t < 520:
        t = b.js("SpoolUp.s.t") - t0; now = b.js(NOW)
        if now != last: print(f"{t:6.1f} s  [{now}]  clicked before: {', '.join(clicks) or '-'}"); last, clicks, quiet = now, [], t
        if t - quiet > 130: print("STUCK at", now, "|", b.js(T.SAY), "| highlighted:", b.js(NEXT)); break
        if b.js("SpoolUp.s.engines.every(e=>e.running)") and all(done()[-1:]): break
        r = b.js(NEXT)
        if r:
            if not r[2]: missed += 1
            for e in ("mousePressed", "mouseReleased"): b.cmd("Input.dispatchMouseEvent", type=e, x=r[0], y=r[1], button="left", clickCount=1)
            clicks.append(r[3]); time.sleep(.45)
        else:
            c = b.js(LEVER)
            if c: b.js(f"SpoolUp.lever('{c}',1,'user')"); clicks.append("lever " + c); time.sleep(.3)
        b.wait(1)
    print(f"{t:6.1f} s  {k}: all engines run {b.js('SpoolUp.s.engines.every(e=>e.running)')}, {sum(done())} of {n} steps done, clicks that hit something else: {missed} | {b.js(T.SAY)}")
    b.size(412, 915); time.sleep(.8); b.shot(out / f"{k}_phone.png"); print("phone: wider than the screen by", max(0, b.js("document.documentElement.scrollWidth-innerWidth")), "px | errors", b.js("__err"))
