"""Puts the whole page into one file that opens with a double click.

  python tools/build.py [target.html] [--only f14]        default: dist/Spool up.html

--only leaves out every other aircraft of the craft folders, so that one half finished file cannot spoil a test.
"""
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"


def text(name):
    return (SRC / name).read_text("utf-8")


def files(part, only=None):
    """Source files of one part in the right order; a star stands for one file per aircraft."""
    out = []
    for f in json.loads(text("order.json"))[part]:
        out += [q.relative_to(SRC).as_posix() for q in sorted(SRC.glob(f)) if not only or q.stem == only] if "*" in f else [f]
    return out


def build(only=None):
    dsp = "\n".join(text(f) for f in files("dsp", only))
    ui = "\n".join(text(f) for f in files("ui", only))
    credits = json.loads((ROOT / "photos" / "credits.json").read_text("utf-8"))
    photos = {k: ["data:image/webp;base64," + base64.b64encode((ROOT / "photos" / f"{k}.webp").read_bytes()).decode(),
                  c["artist"], c["license"], c["page"]] for k, c in credits.items()}
    page = text("page.html")
    for mark, body in {"/*CSS*/": text("style.css"), "/*DSP*/": dsp, "/*PHOTOS*/": "const Photos = " + json.dumps(photos, ensure_ascii=False) + ";", "/*UI*/": ui}.items():
        assert page.count(mark) == 1, mark
        page = page.replace(mark, body if mark == "/*CSS*/" else re.sub(r"</(script)", r"<\\/\1", body, flags=re.I))
    return page


if __name__ == "__main__":
    args = sys.argv[1:]
    only = args.pop(args.index("--only") + 1) if "--only" in args else None
    args = [a for a in args if a != "--only"]
    target = Path(args[0]) if args else ROOT / "dist" / "Spool up.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    page = build(only)
    target.write_text(page, "utf-8", newline="\n")
    print(f"{target}  {len(page.encode()) / 1e6:.2f} MB")
    known = [q for q in (ROOT / "KNOWN_ISSUES.md").read_text("utf-8").splitlines() if q.startswith("- ")]
    print(f"KNOWN ISSUES, {len(known)} open. Show them to the user before anything is uploaded:", *known, sep="\n  ")
