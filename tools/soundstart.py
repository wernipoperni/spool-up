"""Starts the real sound of the finished page, muted, and goes through the aircraft one by one.

  python tools/soundstart.py firefox|edge file|http [part/parts] [csp] [page.html]        csp: rules as strict as inside an artifact

The other tests open the page with #silent, which never touches the speakers. A mistake in the way to the
speakers stays hidden from them, so run this one before every delivery. Nothing can be heard: the last step
to the speakers goes through a volume of zero, and the browser itself is muted as well.
"""
import http.server
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import render

args = sys.argv[1:]
who, how = args[:2]
part = next((a for a in args[2:] if "/" in a and a.replace("/", "").isdigit()), "1/1")
source = Path(next((a for a in args[2:] if a.endswith(".html")), render.ROOT / "dist" / "Spool up.html"))
FIREFOX = r"C:\Program Files\Mozilla Firefox\firefox.exe"
PREFS = {"media.autoplay.default": 0, "media.autoplay.blocking_policy": 0, "media.volume_scale": '"0.0"', "browser.shell.checkDefaultBrowser": "false",
         "datareporting.policy.dataSubmissionEnabled": "false", "toolkit.telemetry.enabled": "false", "app.update.enabled": "false", "browser.aboutwelcome.enabled": "false"}

MUTE = """<script>(() => { const plain = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) {
  if (!(to instanceof AudioDestinationNode)) return plain.call(this, to, ...rest);
  const zero = new GainNode(this.context, { gain: 0, channelCount: to.channelCount, channelCountMode: 'explicit', channelInterpretation: to.channelInterpretation }); plain.call(zero, to); return plain.call(this, zero, ...rest); }; })();</script>"""

TEST = """<script>(async () => {
  const say = t => fetch('BASE/log', { method: 'POST', mode: 'no-cors', body: t }), w = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q);
  let bad = 0; const fail = t => { bad++; return say('FAIL ' + t); };
  addEventListener('error', e => fail('error ' + e.message + ' line ' + e.lineno)); addEventListener('unhandledrejection', e => fail('rejected ' + (e.reason && e.reason.message)));
  const lamps = () => [...document.querySelectorAll('#speakers i')].filter(i => +i.style.getPropertyValue('--l') > 0).map(i => i.dataset.n).join(' ');
  const trouble = () => $('#nosound').hidden ? '' : $('#nosound').textContent;
  const until = async (f, ms) => { for (let t = 0; t < ms; t += 50) { if (f()) return true; await w(50); } return false; };
  const check = async name => { const lit = await until(() => lamps(), 6000), t = trouble(), way = $('#route').textContent; if (!lit || t || !way.startsWith('Playing')) await fail(name + ': ' + (t || way || 'no level')); else await say('ok ' + name + ' | ' + $('#mode').textContent + ' | ' + $('#route').title + ' | ' + lamps()); };
  try {
    await w(500); $('#power').click(); if (!await until(() => $('#route').textContent.startsWith('Playing') || trouble(), 8000)) await fail('no answer from the speakers'); await say('route ' + $('#route').textContent + ' ' + trouble());
    const cards = [...document.querySelectorAll('.card.ready')].filter((c, i) => i % PARTS === PART - 1); if (!cards.length) await fail('no aircraft');
    for (const c of cards) { c.click(); await w(350); $('#skip').click(); await w(900); await check(c.dataset.id); }
    if (PART === 1) { for (const m of ['headphones', 'stereo', '5.1', 'auto']) { const r = $('[name=out][value="' + m + '"]'); r.checked = true; r.dispatchEvent(new Event('change')); await w(1500); await check('choice ' + m); } $('#again').click(); await w(1500); await check('Reconnect'); }
  } catch (e) { await fail(e.message + ' ' + e.stack); }
  await say('END ' + (bad ? bad + ' failed' : 'all fine'));
})()</script></body>"""

done, result = threading.Event(), []


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ok = self.path.startswith("/p")
        self.send_response(200 if ok else 404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        if "csp" in args:
            self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; connect-src *")
        self.end_headers()
        if ok:
            self.wfile.write(page.encode())

    def do_POST(self):
        line = self.rfile.read(int(self.headers["Content-Length"])).decode()
        self.send_response(200)
        self.end_headers()
        print(line, flush=True)
        if line.startswith("END"):
            result.append(line)
            done.set()

    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
base = f"http://127.0.0.1:{server.server_port}"
page = source.read_text("utf-8")
assert page.count("</body>") == 1 and page.count("<head>") == 1
page = page.replace("<head>", "<head>" + MUTE).replace("</body>", TEST.replace("BASE", base).replace("PARTS", part.split("/")[1]).replace("PART", part.split("/")[0]))
threading.Thread(target=server.serve_forever, daemon=True).start()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
    f, profile = Path(d) / "page.html", Path(d) / "profile"
    f.write_text(page, "utf-8")
    profile.mkdir()
    url = f.as_uri() if how == "file" else base + "/p"
    if who == "edge":
        cmd = [render.EDGE, "--headless=new", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--no-first-run", "--window-size=1920,1080", f"--user-data-dir={profile}", url]
    else:
        (profile / "user.js").write_text("".join(f'user_pref("{k}",{v});' for k, v in PREFS.items()))
        cmd = [FIREFOX, "--headless", "--no-remote", "--profile", str(profile), "--window-size", "1920,1080", url]
    p = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not done.wait(100):
        print("TIMEOUT")
    subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)  # only the browser started here
    time.sleep(1)
server.shutdown()
sys.exit(0 if result and result[0] == "END all fine" else 1)
