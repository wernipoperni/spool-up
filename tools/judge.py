"""Compare a rendered stretch with the target values from the literature.

  python tools/judge.py a.wav 54 63 [kind]      kind: idle, military, afterburner

Targets: skewness of the pressure change (crackle) and shock count after Gee et al. (F-35, F-22),
speaker independence, steadiness, artefacts of the 128-sample blocks.
"""
import sys

import numpy as np
import soundfile as sf
from scipy import signal, stats

WANT = {"idle": ((-9, 0.4), (12, 15)), "military": ((1, 7), (12, 15)), "afterburner": ((6, 14), (11, 16))}


def db(v):
    return 20 * np.log10(v + 1e-9)


def judge(path, a, b, kind=None):
    x, sr = sf.read(path, always_2d=True)
    x = x[int(a * sr):int(b * sr)]
    if x.shape[1] == 6:
        names, use = ["L", "R", "C", "SL", "SR"], [0, 1, 2, 4, 5]
    else:
        names, use = [str(i) for i in range(x.shape[1])], list(range(x.shape[1]))
    print(f"\n{path.split(chr(92))[-1]} {a}..{b} s {kind or ''}")
    if x.shape[1] == 6:
        print("  subwoofer %.1f dB, all main speakers together %.1f dB" % (db(x[:, 3].std()), 10 * np.log10((x[:, use] ** 2).mean(0).sum() + 1e-12)))
    for n, c in zip(names, use):
        y = x[:, c]
        d = np.diff(y)
        s = d.std() + 1e-12
        hit = np.flatnonzero(d > 5 * s)
        ev = 0 if len(hit) == 0 else 1 + int((np.diff(hit) > sr * 0.0024).sum())
        up, down = d[d > 0].mean(), -d[d < 0].mean()
        f, p = signal.welch(y, sr, nperseg=8192)
        w = (f > 2000) & (f < 6000)
        slope = np.polyfit(np.log10(f[w]), 10 * np.log10(p[w] + 1e-18), 1)[0]
        sec = y[: len(y) // sr * sr].reshape(-1, sr)
        print(f"  {n:2s} {db(y.std()):6.1f} dB  crackle {stats.skew(d):5.2f}  steepness {up / down:4.2f}  shocks/s {ev / (len(y) / sr):4.0f}  skew {stats.skew(y):5.2f}  "
              f"kurt {stats.kurtosis(y) + 3:4.1f}  crest {db(np.abs(y).max()) - db(y.std()):4.1f}  slope {slope:4.0f} dB/dec  1 s level sd {np.std(db(sec.std(1))):.2f}")
    if kind:
        lo, hi = WANT[kind][0]
        print(f"  target crackle {lo}..{hi}, crest {WANT[kind][1][0]}..{WANT[kind][1][1]}")
    if x.shape[1] == 6:
        for lo, hi in ((40, 120), (300, 1000), (2000, 8000)):
            f, c = signal.coherence(x[:, 0], x[:, 1], sr, nperseg=4096)
            f, e = signal.coherence(x[:, 0], x[:, 4], sr, nperseg=4096)
            m = (f >= lo) & (f <= hi)
            print(f"  shared by L and R {lo}-{hi} Hz: {c[m].mean():.2f}   by L and SL: {e[m].mean():.2f}")
    y = x[:, use].sum(1)
    n = len(y) // 128 * 128
    step = np.abs(np.diff(y))[: n - 1]
    edge = step[127::128].mean() / (np.delete(step, np.s_[127::128]).mean() + 1e-15)
    print(f"  step at block borders against elsewhere {edge:.2f} (1 = clean)   constant offset {np.abs(x.mean(0)).max():.1e}")


if __name__ == "__main__":
    judge(sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4] if len(sys.argv) > 4 else None)
