"""Render engine scenarios to WAV files without making a sound.

The sound code (src/dsp/*.js) runs in a headless Edge as fast as it can; the finished samples come
back through a throw-away local server. Nothing is played and no window opens.

  python tools/render.py b777 start out.wav
  python tools/render.py spitfire all out_folder

Scenarios live in tools/scenarios.json, those of later aircraft in tools/scenarios/<aircraft>.json:
a duration and a list of [time in s, control, value].
"""
import http.server
import json
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import numpy as np
import soundfile as sf

import calm  # noqa: F401  low priority, two at a time
from build import files

ROOT = Path(__file__).resolve().parent.parent
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
CHANNELS = 6

PAGE = """<!DOCTYPE html><meta charset="utf-8"><script>%s</script><script>
(async () => {
  const job = %s, post = (p, b) => fetch(p, { method: 'POST', body: b });
  try {
    const sim = new FlightSound.Sim(job.rate, job.plane, job.options || {});
    const n = Math.round(job.seconds * job.rate / 128), out = [];
    for (let c = 0; c < 6; c++) out.push(new Float32Array(n * 128));
    const ev = job.events.slice().sort((a, b) => a[0] - b[0]), log = [];
    let k = 0; const t0 = performance.now(); let worst = 0;
    for (let i = 0; i < n; i++) {
      const t = i * 128 / job.rate;
      while (k < ev.length && ev[k][0] <= t) { sim.control(ev[k][1], ev[k][2]); k++; }
      const q = performance.now();
      sim.process(out.map(a => a.subarray(i * 128, i * 128 + 128)), 128);
      worst = Math.max(worst, performance.now() - q);
      if (i %% 75 === 0 && sim.state) log.push([+t.toFixed(2), sim.state()]);
    }
    const ms = performance.now() - t0;
    for (let c = 0; c < 6; c++) await post('/ch' + c, out[c]);
    await post('/done', JSON.stringify({ load: ms / 1000 / job.seconds, worst, log }));
  } catch (e) { await post('/done', JSON.stringify({ error: e.message + '\\n' + e.stack })); }
})();
</script>"""


def sources(only=None):
    """All sound files in the order the build uses them."""
    return "\n".join((ROOT / "src" / f).read_text("utf-8") for f in files("dsp", only) + files("test"))


def render(plane, scenario, options=None, rate=48000, timeout=240):
    """Return (samples [n, 6], info)."""
    job = dict(plane=plane, rate=rate, seconds=scenario["seconds"], events=scenario["events"], options=options or {})
    page = (PAGE % (sources(plane).replace("</script", "<\\/script"), json.dumps(job))).encode()
    got, ready = {}, threading.Event()

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200 if self.path == "/" else 404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            if self.path == "/":
                self.wfile.write(page)

        def do_POST(self):
            got[self.path] = self.rfile.read(int(self.headers["Content-Length"]))
            self.send_response(200)
            self.end_headers()
            if self.path == "/done":
                ready.set()

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
        p = subprocess.Popen([EDGE, "--headless=new", "--disable-gpu", "--mute-audio", "--no-first-run", f"--user-data-dir={prof}",
                              f"http://127.0.0.1:{srv.server_port}/"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ok = ready.wait(timeout)
        p.terminate()
        p.wait(10)
        time.sleep(0.2)
    srv.shutdown()
    if not ok:
        raise TimeoutError(f"{plane}: no answer within {timeout} s")
    info = json.loads(got["/done"])
    if "error" in info:
        raise RuntimeError(info["error"])
    return np.stack([np.frombuffer(got[f"/ch{c}"], np.float32) for c in range(CHANNELS)], 1), info


def scenarios():
    out = json.loads((ROOT / "tools" / "scenarios.json").read_text("utf-8"))
    for f in sorted((ROOT / "tools" / "scenarios").glob("*.json")):
        out[f.stem] = json.loads(f.read_text("utf-8"))
    return out


if __name__ == "__main__":
    plane, name, target = sys.argv[1:4]
    todo = scenarios()[plane]
    for s in (todo if name == "all" else [name]):
        x, info = render(plane, todo[s], todo[s].get("options"))
        out = Path(target)
        if name == "all":
            out.mkdir(parents=True, exist_ok=True)
            out = out / f"{plane}_{s}.wav"
        sf.write(out, x, 48000, subtype="FLOAT")
        print(f"{out}  {len(x) / 48000:.1f} s  CPU {info['load'] * 100:.0f} % of one core, slowest block {info['worst']:.2f} ms, "
              f"peak {np.abs(x).max():.2f}, bad samples {int((~np.isfinite(x)).sum())}")
