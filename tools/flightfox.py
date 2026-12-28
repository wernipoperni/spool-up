"""Flies one fly-by in a headless Firefox, silent: do the pictures come, how many per second, any error?

  python tools/flightfox.py page.html picture.jpg
"""
import base64
import http.server
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import calm  # noqa: F401  low priority, two at a time
from soundprefs import FIREFOX, PREFS

TEST = """<script>(async () => {
  const say = t => fetch('/log', { method: 'POST', body: t }), w = ms => new Promise(r => setTimeout(r, ms)); addEventListener('error', e => say('FAIL ' + e.message + ' line ' + e.lineno));
  const until = async (f, ms) => { for (let t = 0; t < ms; t += 20) { if (f()) return true; await w(20); } return false; };
  try {
    await w(500); document.querySelector('#power').click(); await until(() => SpoolUp.s, 8000); await w(500); SpoolUp.skip(); await w(1500); const F = SpoolUp.flight; await say('ready ' + !!(F && F.ready));
    const d = F.view.gl.getExtension('WEBGL_debug_renderer_info'); await say('graphics ' + F.view.gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : F.view.gl.RENDERER));
    const old = F.view.draw.bind(F.view), at = []; let pic = null; F.view.draw = o => { old(o); at.push(performance.now()); if (!pic && o.t - (SpoolUp.s.path || { t0: 1e9 }).t0 > 4.95) { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; c.getContext('2d').drawImage(F.cv, 0, 0, 1280, 720); pic = c.toDataURL('image/jpeg', .9); } };
    SpoolUp.fly('fly'); await until(() => SpoolUp.flying, 8000); await until(() => !SpoolUp.flying, 20000);
    await say(`${at.length} pictures, ${(1000 * (at.length - 1) / (at[at.length - 1] - at[0])).toFixed(0)} per second at ${F.view.W}x${F.view.H}, GL error ${F.view.gl.getError()}, dead ${!!F.dead}`); if (pic) await say('PIC' + pic.split(',')[1]);
  } catch (e) { await say('FAIL ' + e.message); }
  await say('END');
})()</script></body>"""
page = Path(sys.argv[1]).read_text("utf-8").replace("</body>", TEST).encode()
done = threading.Event()


class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ok = self.path.startswith("/p")
        self.send_response(200 if ok else 404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        if ok:
            self.wfile.write(page)

    def do_POST(self):
        t = self.rfile.read(int(self.headers["Content-Length"])).decode()
        self.send_response(200)
        self.end_headers()
        if t.startswith("PIC"):
            Path(sys.argv[2]).write_bytes(base64.b64decode(t[3:]))
        elif t == "END":
            done.set()
        else:
            print(t, flush=True)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
    (Path(d) / "user.js").write_text("".join(f'user_pref("{k}",{v});' for k, v in PREFS.items()))
    p = subprocess.Popen([FIREFOX, "--headless", "--no-remote", "--profile", d, "--window-size", "1920,1080", f"http://127.0.0.1:{srv.server_port}/p#silent,f14"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not done.wait(70):
        print("TIMEOUT")
    subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)  # only the browser started here
    time.sleep(1)
srv.shutdown()
