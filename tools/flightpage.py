"""Goes through both flights in the real page, silent and invisible, with real clicks. Prints what it finds, leaves pictures.

  python tools/flightpage.py out_folder [width height [take|fly|boom]]
"""
import json
import sys
import time
from pathlib import Path

from tryout import Page

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
size = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1920, 1080)
part = sys.argv[4] if len(sys.argv) > 4 else "all"
CLICK = "(q=>{const e=document.querySelector(q);if(!e||getComputedStyle(e).visibility==='hidden'||!e.offsetParent&&getComputedStyle(e).position!=='fixed')return 'NOT CLICKABLE '+q;e.click();return 'ok'})(%s)"
# every picture: when, where the drawn aircraft is, what the sound code says at that moment
SPY = """(() => { const f = SpoolUp.flight, old = f.view.draw.bind(f.view); window.__f = []; let last = performance.now();
  f.view.draw = o => { const a = performance.now(); old(o); f.view.gl.finish(); const b = performance.now(); __f.push([a, b - a, o.t, o.pose[12], o.pose[13], o.pose[14], o.away, o.fov]); }; })()"""


def smooth(b, name):
    f = b.js("__f.splice(0)")
    if len(f) < 10:
        print(name, "ONLY", len(f), "pictures")
        return
    gap = [y[0] - x[0] for x, y in zip(f, f[1:])]
    move = [((y[3] - x[3]) ** 2 + (y[4] - x[4]) ** 2 + (y[5] - x[5]) ** 2) ** 0.5 for x, y in zip(f, f[1:])]
    clock = [(y[2] - x[2]) * 1000 for x, y in zip(f, f[1:])]
    back = sum(c < 0 for c in clock)
    err = sorted(abs(c - g) for c, g in zip(clock, gap))
    print(f"{name}: {len(f)} pictures, {1000 * (len(f) - 1) / (f[-1][0] - f[0][0]):.0f} per second, drawing {sum(x[1] for x in f) / len(f):.1f} ms (worst {max(x[1] for x in f):.1f}), "
          f"clock runs back {back} times, clock against wall: middle {err[len(err) // 2]:.2f} ms, 99 % {err[int(len(err) * .99)]:.2f} ms, biggest step {max(move):.1f} m")


with Page("f14", size) as b:
    try:
        b.js("document.querySelector('#power').click()")
        b.until("window.SpoolUp && SpoolUp.s")
        time.sleep(1)
        b.js("SpoolUp.skip()")
        b.wait(3)
        print("night view ready:", b.js("!!SpoolUp.flight && SpoolUp.flight.ready"), "| canvas", b.js("getComputedStyle(document.querySelector('#sky')).visibility"))
        b.js(SPY)
        if part in ("all", "take"):
            print("take-off button:", b.js(CLICK % "'#takeoff'"))
            b.until("SpoolUp.flying", 10)
            time.sleep(2)
            b.shot(out / "p_take_wait.png")
            print("hidden panel:", b.js("getComputedStyle(document.querySelector('#app')).visibility"), "| hud", b.js("document.querySelector('#hud').innerText.replace(/\\n+/g,' / ')"))
            b.until("SpoolUp.s.place[0]>395", 40)
            b.shot(out / "p_take_pass.png")
            b.cmd("Input.dispatchMouseEvent", type="mouseMoved", x=500, y=400)
            b.cmd("Input.dispatchMouseEvent", type="mouseMoved", x=560, y=430)
            time.sleep(0.5)
            print("mouse moved, panel:", b.js("getComputedStyle(document.querySelector('#app')).visibility"))
            b.shot(out / "p_take_awake.png")
            time.sleep(3.2)
            print("mouse still, panel:", b.js("getComputedStyle(document.querySelector('#app')).visibility"))
            b.until("SpoolUp.s.place[2]>150", 20)
            b.shot(out / "p_take_climb.png")
            smooth(b, "take-off")
            print("back button:", b.js(CLICK % "'#hudback'"))
            time.sleep(1.2)
            print("at the stand:", b.js("[SpoolUp.flying,SpoolUp.s.view,SpoolUp.s.motion,getComputedStyle(document.querySelector('#app')).visibility,getComputedStyle(document.querySelector('#sky')).visibility]"))
            b.shot(out / "p_stand.png")
        if part in ("all", "fly"):
            b.js("__f.splice(0)")
            print("fly-by button:", b.js(CLICK % "'#flyby'"))
            b.until("SpoolUp.flying", 10)
            print("path:", b.js("JSON.stringify(SpoolUp.s.path)"))
            time.sleep(1.5)
            b.shot(out / "p_fly_far.png")
            b.until("SpoolUp.s.fly>.415", 20)
            b.shot(out / "p_fly_near.png")
            print("comes back by itself:", b.until("!SpoolUp.trip", 40), b.js("[SpoolUp.flying,SpoolUp.s.view]"))
            smooth(b, "fly-by")
            b.js("localStorage.setItem('spoolup.pass.f14','[400,200]')")
            b.js("SpoolUp.fly('fly')")
            b.until("SpoolUp.s.path", 10)
            print("own fly-by:", b.js("[SpoolUp.s.path.speed*3.6,SpoolUp.s.path.height,SpoolUp.s.path.side]"), b.js("document.querySelector('#say').textContent"))
            b.until("SpoolUp.s.fly>.5", 40)
            b.shot(out / "p_fly_own.png")
            b.js("SpoolUp.land()")
            time.sleep(1)
            print("other aircraft, old view:", b.js("Object.keys(Hulls).join()"))
        if part in ("all", "boom"):
            time.sleep(0.6)
            b.js("__f.splice(0)")
            print("boom button:", b.js(CLICK % "'#boom'"))
            b.until("SpoolUp.flying", 10)
            time.sleep(1)
            print("before:", b.js("document.querySelector('#hud').innerText.replace(/\\n+/g,' / ')"))
            b.until("SpoolUp.s.t>SpoolUp.s.path.bang", 20)
            b.shot(out / "p_boom.png")
            time.sleep(0.8)
            print("after:", b.js("document.querySelector('#hud').innerText.replace(/\\n+/g,' / ')"))
            time.sleep(2.4)
            print("later:", b.js("document.querySelector('#hudsay').textContent"))
            print("comes back by itself:", b.until("!SpoolUp.trip", 40), b.js("[SpoolUp.flying,SpoolUp.s.view]"))
            smooth(b, "boom")
            time.sleep(1.5)
            b.shot(out / "p_stand2.png")
    finally:
        print("errors:", json.dumps(b.js("__err")))
