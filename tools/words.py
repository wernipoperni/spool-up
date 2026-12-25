"""Finds explanations that have no English version yet, and English ones nobody uses any more. Silent, no window.  python tools/words.py"""
import sys
from tryout import Page

sys.stdout.reconfigure(encoding="utf-8")
with Page("spitfire", only=False) as b:
    n, missing, unused = b.js("""(() => {
      const used = new Set(); for (const k in Planes) for (const q of [...Planes[k].steps, ...Planes[k].then]) for (const t of [...q.de, ...(q.oops || [])]) used.add(t);
      return [used.size, [...used].filter(t => !English.has(t)), [...English.keys()].filter(t => !used.has(t))]; })()""")
print(n, "explanations,", len(missing), "without English,", len(unused), "English ones unused")
for t in missing: print("  missing:", t)
for t in unused: print("  unused:", t)
sys.exit(1 if missing else 0)
