"""Level per speaker, second by second: shows whether a flyby really travels through the room.

  python tools/levels.py a.wav [b.wav ...]
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

for f in sys.argv[1:]:
    x, sr = sf.read(f, always_2d=True)
    print(f"\n{Path(f).name}\n  s     L     R     C   LFE    SL    SR   centre of the spectrum in Hz")
    for s in range(len(x) // sr):
        q = x[s * sr:(s + 1) * sr]
        lv = 20 * np.log10(np.sqrt((q ** 2).mean(0)) + 1e-6)
        m = q[:, [i for i in range(q.shape[1]) if i != 3]].sum(1)
        p = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
        cen = (p * np.fft.rfftfreq(len(m), 1 / sr)).sum() / (p.sum() + 1e-20)
        print(f"{s:3d} " + " ".join(f"{v:5.0f}" for v in lv) + f"   {cen:6.0f}")
