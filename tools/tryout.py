"""Tries one aircraft in the real page: silent, in a headless browser, nothing is played and no window opens.

  python tools/tryout.py f14 out_folder [start|fly]

start: the automatic start, idle, half and full power. fly: every listening place, take-off, fly-by and shutdown.
Without either word both run side by side. Prints what the page says and leaves pictures in the folder.
"""
import base64
import http.server
import json
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

import websocket

import calm  # noqa: F401  low priority, two at a time
from build import build
from render import EDGE

WATCH = "<script>window.__err=[];addEventListener('error',e=>__err.push(e.message+' @'+e.lineno));addEventListener('unhandledrejection',e=>__err.push('promise '+(e.reason&&e.reason.message)));{const c=console.error;console.error=(...a)=>{__err.push(a.join(' '));c(...a)}}</script>"
STATE = "SpoolUp.s.engines.map(e=>e.rpm!==undefined?Math.round(e.rpm)+' rpm '+e.boost.toFixed(1)+(e.running?' runs':''):Math.round(e.n1)+'/'+Math.round(e.n2)+' '+Math.round(e.egt)+'C'+(e.ab>.02?' ab'+e.ab.toFixed(2):'')+(e.running?' runs':'')).join(' | ')"
NOW = "[...document.querySelectorAll('.check.now .what')].map(x=>x.textContent).join('|')"
SAY = "document.querySelector('#say').textContent"
HEAR = "document.querySelector('#hear').textContent"


class Page:
    def __init__(self, plane, size=(1920, 1080), only=True):
        html = build(plane if only else None)
        a = "owed = Math.min(owed + (now - last) * sr / 1000, sr * 0.3)"
        assert html.count(a) == 1
        html = html.replace(a, "owed = Math.min(owed + (now - last) * sr / 1000 * (window.__speed || 1), sr * 0.3 * (window.__speed || 1))").replace("<head>", "<head>" + WATCH, 1)
        body = html.encode()

        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                ok = self.path.startswith("/p")
                self.send_response(200 if ok else 404)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                if ok:
                    self.wfile.write(body)

            def log_message(self, *a):
                pass

        self.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        prof = Path(self.tmp.name) / "prof"
        prof.mkdir()
        self.p = subprocess.Popen([EDGE, "--headless=new", "--mute-audio", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", "--remote-allow-origins=*",
                                   f"--window-size={size[0]},{size[1]}", f"--user-data-dir={prof}", "about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        f, t0, port = prof / "DevToolsActivePort", time.time(), None
        while time.time() - t0 < 25 and not port:
            try:
                port = int(f.read_text().split("\n")[0])
            except (OSError, ValueError):
                time.sleep(0.05)
        tab = None
        while not tab:
            tab = next((t for t in json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")) if t["type"] == "page"), None)
        self.ws, self.n = websocket.create_connection(tab["webSocketDebuggerUrl"], timeout=60), 0
        self.cmd("Page.enable")
        self.size(*size)
        self.cmd("Emulation.setFocusEmulationEnabled", enabled=True)
        self.cmd("Page.navigate", url=f"http://127.0.0.1:{self.srv.server_port}/p#silent-{plane}")
        self.until("document.readyState==='complete' && document.querySelector('#name') && document.querySelector('#name').textContent!==''")

    def size(self, w, h):
        self.cmd("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=False)

    def cmd(self, method, **params):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.n:
                if "error" in m:
                    raise RuntimeError(m["error"])
                return m["result"]

    def js(self, code):
        r = self.cmd("Runtime.evaluate", expression=code, returnByValue=True, awaitPromise=True, userGesture=True)
        if "exceptionDetails" in r:
            raise RuntimeError(json.dumps(r["exceptionDetails"])[:900])
        return r["result"].get("value")

    def until(self, code, secs=30):
        t0 = time.time()
        while time.time() - t0 < secs:
            if self.js("!!(" + code + ")"):
                return True
            time.sleep(0.04)
        return False

    def wait(self, secs, speed=6):
        """Lets the aircraft live on for some seconds of its own time."""
        t = self.js(f"window.__speed={speed}, SpoolUp.s.t")
        self.until(f"SpoolUp.s.t>{t + secs}", 60)
        self.js("window.__speed=1")

    def shot(self, name):
        Path(name).write_bytes(base64.b64decode(self.cmd("Page.captureScreenshot", format="png")["data"]))

    def close(self):
        subprocess.run(["taskkill", "/PID", str(self.p.pid), "/T", "/F"], capture_output=True)
        self.srv.shutdown()
        time.sleep(0.4)
        self.tmp.cleanup()

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


def tryout(plane, out, part, print=print):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    with Page(plane) as b:
        try:
            b.shot(out / f"{plane}_0_gate.png")
            b.js("document.querySelector('#power').click()")
            b.until("window.SpoolUp && SpoolUp.s")
            time.sleep(1)
            print(b.js("document.querySelector('#name').textContent"), "| cold:", b.js(STATE), "|", b.js(SAY), "|", b.js(HEAR))
            if part == "start":
                b.shot(out / f"{plane}_1_cold.png")
                b.js("SpoolUp.startAuto()")
            else:
                b.js("SpoolUp.skip()")
                b.wait(2)
            t0, seen, mid = b.js("SpoolUp.s.t"), None, False
            while part == "start" and b.js("SpoolUp.s.t") - t0 < 420 and not b.js("SpoolUp.s.engines.every(e=>e.running)"):
                b.wait(1.5)
                line = (b.js(NOW), b.js(SAY), b.js(HEAR))
                if line[0] != seen:
                    print(f"{b.js('SpoolUp.s.t') - t0:6.1f} s  [{line[0]}]  {line[1]}  <{line[2]}>  {b.js(STATE)}")
                    seen = line[0]
                if not mid and b.js("SpoolUp.s.engines.some(e=>e.lit||e.rpm>100)"):
                    mid = True
                    b.shot(out / f"{plane}_2_starting.png")
            b.wait(6)
            print("idle:", b.js("SpoolUp.s.engines.every(e=>e.running)"), b.js(STATE), "|", b.js(SAY), "|", b.js(HEAR))
            if part == "start":
                b.shot(out / f"{plane}_3_idle.png")
            for v in (0.5, 1) if part == "start" else (1,):
                b.js(f"SpoolUp.lever(Object.keys(SpoolUp.ui).find(c=>c.startsWith('throttle')),{v},'user')")
                b.wait(9)
                print("lever", v, b.js(STATE), "|", b.js(SAY), "|", b.js(HEAR))
            time.sleep(0.5)
            for w, h in ((1920, 1080), (1366, 768), (2560, 1440)) if part == "start" else ():
                b.size(w, h)
                time.sleep(0.7)
                b.shot(out / f"{plane}_4_full_{w}.png")
            b.size(1920, 1080)
            if part == "fly":
                for v in b.js("[...document.querySelectorAll('#views .chip')].map(c=>(c.click(),c.textContent))"):
                    b.js(f"[...document.querySelectorAll('#views .chip')].find(c=>c.textContent==={json.dumps(v)}).click()")
                    b.wait(2, 2)
                    print("place", v, "->", b.js("SpoolUp.s.view"), "meter", b.js("SpoolUp.s.meter.map(v=>+v.toFixed(3))"))
                b.js("SpoolUp.fly('take')")
                b.wait(16, 3)
                b.shot(out / f"{plane}_5_takeoff.png")
                for _ in range(14):
                    b.wait(5)
                    if b.js("SpoolUp.s.motion==='air'"):
                        break
                print("take-off:", b.js("[SpoolUp.s.motion,Math.round(SpoolUp.s.speed*3.6)+' km/h',Math.round(SpoolUp.s.place[2])+' m high',Math.round(SpoolUp.s.place[0])+' m along']"))
                b.js("SpoolUp.land()")
                b.wait(2, 2)
                b.js("SpoolUp.fly('fly')")
                b.until("SpoolUp.s.fly!==null", 15)
                b.until("SpoolUp.s.fly>.44", 40)
                b.shot(out / f"{plane}_6_flyby.png")
                print("fly-by:", b.js(SAY), b.js("[Math.round(SpoolUp.s.speed*3.6),Math.round(SpoolUp.s.place[2])]"), "back:", b.until("!SpoolUp.trip", 40), b.js("SpoolUp.s.view"))
                b.js("SpoolUp.startAuto()")
                b.wait(4, 3)
                print("shutdown:", b.js(STATE), "|", b.js(SAY))
                b.wait(90, 8)
                print("90 s later:", b.js(STATE), "|", b.js(SAY), "| ending", b.js("SpoolUp.ending"))
        finally:
            print("errors:", b.js("__err"))


if __name__ == "__main__":
    said, parts = {}, sys.argv[3:] or ["start", "fly"]
    runs = [threading.Thread(target=tryout, args=(sys.argv[1], sys.argv[2], q, lambda *a, q=q: said.setdefault(q, []).append(" ".join(map(str, a))))) for q in parts]
    [r.start() for r in runs]
    [r.join() for r in runs]
    sys.stdout.reconfigure(encoding="utf-8")
    for q in parts:
        print(f"--- {q}\n" + "\n".join(said.get(q, ["nothing said, it failed at once"])))
