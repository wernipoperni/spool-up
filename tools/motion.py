"""Flies a take-off or a fly-by with the real sound code and draws single pictures of it. Nothing opens, nothing sounds.

  python tools/motion.py out_folder fly|take|bang w h time,time,...  [speed km/h, height m]     times in seconds after the start of the flight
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

from PIL import Image, ImageDraw

import calm  # noqa: F401  low priority, two at a time
from render import EDGE, sources

SRC = Path(__file__).resolve().parent.parent / "src" / "ui"
PAGE = """<!DOCTYPE html><meta charset=utf-8><style>body{margin:0;background:#000}canvas{width:%dpx;height:%dpx}</style><canvas id=c></canvas><script>%s</script><script>%s</script><script>
(async () => {
  const post = (p, b) => fetch(p, { method: 'POST', body: b }), J = %s;
  try {
    const sim = new FlightSound.Sim(48000, 'f14', { view: 'beside' }), out = Array.from({ length: 6 }, () => new Float32Array(128)), S = new FlightScene(c);
    S.load('f14', sim.plane.views.runway.at); sim.control('warm', 1); for (const n of [1, 2]) { sim.control('throttle' + n, 1); sim.control('reheat' + n, 1); } sim.control('follow', 1);
    let n = 0; const run = to => { while (sim.t < to) { sim.process(out, 128); if (++n %% 12 === 0) S.hear(sim.state(), sim.t); } };
    if (J.kind === 'take') { sim.control('view', 'runway'); run(5); sim.control('takeoff', 1); } else { run(4); const side = FlightScene.beside(J.height || 50); sim.control('flyby', J.kind === 'bang' ? { boom: 1 } : J.speed ? { speed: J.speed / 3.6, height: J.height, side } : { side }); while (!sim.fly) run(sim.t + 0.01); }
    while (sim.lead) run(sim.t + 0.01); const t0 = J.kind === 'bang' ? sim.fly.boom.t : sim.t; S.off = 0; let sum = 0, cnt = 0;
    for (const T of J.times) {
      run(t0 + T + 0.1); S.size(); const o = S.shot(t0 + T); o.k = S.k * 1.25; const a = performance.now(); S.view.draw(o); const px = new Uint8Array(4); S.view.gl.readPixels(0, 0, 1, 1, S.view.gl.RGBA, S.view.gl.UNSIGNED_BYTE, px); const ms = performance.now() - a; if (cnt++) sum += ms;
      const q = document.createElement('canvas'); q.width = J.w; q.height = J.h; const x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, J.w, J.h);
      await post('/pic?' + T + '&' + encodeURIComponent(`${T.toFixed(2)} s  ${Math.round(o.speed * 3.6)} km/h  ${Math.round(o.height)} m up  ${Math.round(o.away)} m away  lens ${o.fov.toFixed(1)}`), q.toDataURL('image/jpeg', 0.92));
    }
    await post('/done', `ms per picture ${(sum / Math.max(1, cnt - 1)).toFixed(1)} at ${S.view.W}x${S.view.H}, GL error ${S.view.gl.getError()}`);
  } catch (e) { await post('/done', e.message + '\\n' + e.stack); }
})();
</script>"""


def main(out, job):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    code = "\n".join((SRC / f).read_text("utf-8") for f in ("mesh.js", "flight.js", "hull/f14.js", "scene.js"))
    page = (PAGE % (job["w"], job["h"], sources("f14"), code, json.dumps(job))).encode()
    ready, pics = threading.Event(), []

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
                print(b)
                ready.set()
                return
            from urllib.parse import unquote
            t, text = self.path.split("?")[1].split("&")
            im = Image.open(io.BytesIO(base64.b64decode(b.split(",")[1])))
            ImageDraw.Draw(im).text((10, 8), unquote(text), fill=(230, 220, 190), font_size=max(14, job["h"] // 24))
            pics.append(im)
            im.save(out / f"{job['kind']}_{float(t):06.2f}.jpg", quality=92)

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
        p = subprocess.Popen([EDGE, "--headless=new", "--mute-audio", "--no-first-run", f"--user-data-dir={prof}", f"http://127.0.0.1:{srv.server_port}/"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if not ready.wait(150):
            print("TIMEOUT")
        subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)
        time.sleep(0.3)
    srv.shutdown()
    if pics:
        cols = 3
        w, h = pics[0].size
        sheet = Image.new("RGB", (w * cols, h * -(-len(pics) // cols)))
        for k, im in enumerate(pics):
            sheet.paste(im, (k % cols * w, k // cols * h))
        sheet.save(out / f"{job['kind']}_sheet.jpg", quality=90)


if __name__ == "__main__":
    a = sys.argv
    main(a[1], dict(kind=a[2], w=int(a[3]), h=int(a[4]), times=[float(x) for x in a[5].split(",")], speed=float(a[6]) if len(a) > 6 else 0, height=float(a[7]) if len(a) > 7 else 0))
