"""Draws a cutaway engine in a headless browser and saves pictures. Nothing opens, nothing sounds.

  python tools/draw.py out_folder f14 [name|n1=100,n2=100,ab=1|yaw,pitch,zoom ...]

Without states it draws four: cold, idle, full power, and full power from the other side.
State of a jet: n1 n2 (percent) lit hot ab reverser green. State of a piston engine: rpm boost running starter flame smoke pitch.
"""
import base64
import http.server
import io
import json
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

from PIL import Image

import calm  # noqa: F401  low priority, two at a time
from build import SRC, files
from render import EDGE

JET = dict(n1=0, n2=0, lit=False, hot=0, ab=0, reverser=0, green=0)
PISTON = dict(rpm=0, boost=-10, running=False, starter=0, flame=0, smoke=0, pitch=0)
USUAL = {False: [("cold", {}, "0,0,1"), ("idle", dict(n1=30, n2=68, lit=True), "0,0,1"), ("full", dict(n1=100, n2=100, lit=True, ab=1), "0,0,1"), ("side", dict(n1=100, n2=100, lit=True, ab=1), "0.9,0.15,1")],
         True: [("cold", {}, "0,0,1"), ("idle", dict(rpm=700, running=True, boost=-8), "0,0,1"), ("full", dict(rpm=2900, running=True, boost=14, flame=0.6, pitch=0.6), "0,0,1"), ("side", dict(rpm=700, running=True, boost=-8), "0.9,0.15,1")]}

PAGE = """<!DOCTYPE html><meta charset=utf-8><style>body{margin:0;background:#0b0d10}canvas{width:1500px;height:800px;display:block}</style><canvas id=c></canvas><script>%s</script><script>
(async () => {
  const post = (p, b) => fetch(p, { method: 'POST', body: b }), plane = %s, jobs = %s, base = %s;
  try {
    const V = new EngineView(c); V.load(plane); const piston = !!V.m.piston;
    for (const [name, st, cam] of jobs || %s[piston ? 1 : 0]) {
      const state = Object.assign({}, base[piston ? 1 : 0], st); V.load(plane); V.want = cam.split(',').map(Number);
      for (let i = 0; i < 200; i++) V.move(1 / 60, state); const t = performance.now(); for (let i = 0; i < 60; i++) V.frame(1 / 60, state); const ms = (performance.now() - t) / 60;
      const o = document.createElement('canvas'); o.width = 1500; o.height = 800; const x = o.getContext('2d'); x.fillStyle = '#0b0d10'; x.fillRect(0, 0, 1500, 800); x.drawImage(c, 0, 0, 1500, 800);
      await post('/pic?' + encodeURIComponent(name) + '&' + ms.toFixed(1), o.toDataURL('image/png'));
    }
    await post('/done', '');
  } catch (e) { await post('/done', e.message + '\\n' + e.stack); }
})();
</script>"""


def main(out, plane, jobs):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    code = "\n".join((SRC / f).read_text("utf-8") for f in files("ui", plane) if f.split("/")[-1] in ("mesh.js", "models.js", "draw.js", "planes.js") or "craft" in f)
    usual = [[list(j) for j in USUAL[False]], [list(j) for j in USUAL[True]]]
    page = (PAGE % (code, json.dumps(plane), json.dumps(jobs or None), json.dumps([JET, PISTON]), json.dumps(usual))).encode()
    ready = threading.Event()

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200 if self.path == "/" else 404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            if self.path == "/":
                self.wfile.write(page)

        def do_POST(self):
            b = self.rfile.read(int(self.headers["Content-Length"])).decode()
            self.send_response(200)
            self.end_headers()
            if self.path == "/done":
                print(b or "done")
                ready.set()
                return
            name, ms = self.path.split("?")[1].split("&")
            f = out / f"{plane}_{name}.png"
            Image.open(io.BytesIO(base64.b64decode(b.split(",")[1]))).save(f)
            print(f, ms, "ms per picture")

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
        p = subprocess.Popen([EDGE, "--headless=new", "--mute-audio", "--no-first-run", "--window-size=1500,800", f"--user-data-dir={prof}", f"http://127.0.0.1:{srv.server_port}/"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if not ready.wait(75):
            print("TIMEOUT")
        subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)
        time.sleep(0.3)
    srv.shutdown()


if __name__ == "__main__":
    jobs = []
    for a in sys.argv[3:]:
        q = a.split("|")
        state = {k: float(v) for k, v in (s.split("=") for s in q[1].split(","))} if len(q) > 1 and q[1] else {}
        jobs.append([q[0], state, q[2] if len(q) > 2 else "0,0,1"])
    main(sys.argv[1], sys.argv[2], jobs)
