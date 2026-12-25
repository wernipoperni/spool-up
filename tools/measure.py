"""Judge a rendered or recorded sound by numbers, since nobody listens here.

  python tools/measure.py a.wav [b.wav ...] [--from 10] [--to 20] [--png out.png]

Per file: level per channel, third-octave spectrum, liveliness, crackle measure, tones that stick out,
and how independent the speakers are. Several files are lined up side by side.
"""
import argparse
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal, stats

NAMES = ["L", "R", "C", "LFE", "SL", "SR"]
BANDS = 1000 * 2.0 ** (np.arange(-18, 14) / 3)  # 15.6 Hz .. 20 kHz


def load(path, a=0, b=None):
    x, sr = sf.read(path, always_2d=True, dtype="float32")
    return x[int(a * sr): int(b * sr) if b else None], sr


def third_octaves(x, sr):
    """Level per third-octave band in dB."""
    f, p = signal.welch(x, sr, nperseg=min(len(x), 16384))
    df = f[1] - f[0]
    out = []
    for c in BANDS:
        m = (f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))
        out.append(10 * np.log10(p[m].sum() * df + 1e-14) if m.any() else np.nan)
    return np.array(out)


def tones(x, sr, top=12):
    """Lines that stand out of the noise floor: (frequency, dB above floor, width in Hz)."""
    n = min(len(x), 65536)
    f, p = signal.welch(x, sr, nperseg=n, window="blackmanharris")
    d = 10 * np.log10(p + 1e-16)
    k = max(31, int(len(d) * 0.004) | 1)
    floor = signal.medfilt(d, k)
    pk, pr = signal.find_peaks(d - floor, height=8, distance=6)
    order = np.argsort(pr["peak_heights"])[::-1][:top]
    w = signal.peak_widths(d - floor, pk[order], rel_height=0.3)[0] * (f[1] - f[0])
    return sorted((round(float(f[pk[i]]), 1), round(float(pr["peak_heights"][i]), 1), round(float(w[j]), 1)) for j, i in enumerate(order))


def crackle(x, sr):
    """Skewness of the pressure change; real afterburner crackle sits clearly above 3."""
    y = signal.sosfiltfilt(signal.butter(2, [20, 12000], "bandpass", fs=sr, output="sos"), x)
    d = np.diff(y)
    return float(stats.skew(d)), float(stats.skew(y)), float(stats.kurtosis(y))


def liveliness(x, sr):
    """Standard deviation of the 50 ms level in dB: 0 = dead constant, real engines outdoors 1 to 3."""
    n = int(sr * 0.05)
    r = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12)
    return float(np.std(20 * np.log10(r)))


def report(path, a, b):
    x, sr = load(path, a, b)
    print(f"\n=== {Path(path).name}  {len(x) / sr:.1f} s, {x.shape[1]} channels, {sr} Hz")
    lv = 20 * np.log10(np.sqrt((x ** 2).mean(0)) + 1e-9)
    pk = 20 * np.log10(np.abs(x).max(0) + 1e-9)
    names = NAMES if x.shape[1] == 6 else [str(i) for i in range(x.shape[1])]
    print("level dBFS   " + "  ".join(f"{n} {v:.1f} (peak {p:.1f})" for n, v, p in zip(names, lv, pk)))
    mono = x[:, [0, 1, 2]].sum(1) if x.shape[1] == 6 else x.mean(1)
    dk, sk, ku = crackle(mono, sr)
    print(f"crackle (skew of change) {dk:.2f}   skew {sk:.2f}   kurtosis {ku:.2f}   liveliness {liveliness(mono, sr):.2f} dB   crest {20 * np.log10(np.abs(mono).max() / mono.std()):.1f} dB")
    print("tones Hz/dB over floor/width:", tones(mono, sr))
    if x.shape[1] == 6:
        c = np.corrcoef(x[:, [0, 1, 2, 4, 5]].T)
        print("correlation L-R %.2f  L-C %.2f  SL-SR %.2f  L-SL %.2f" % (c[0, 1], c[0, 2], c[3, 4], c[0, 3]))
    return third_octaves(mono, sr)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--from", dest="a", type=float, default=0)
    ap.add_argument("--to", dest="b", type=float)
    ap.add_argument("--png")
    o = ap.parse_args()
    cols = [report(f, o.a, o.b) for f in o.files]
    print("\nthird octaves, dB relative to the total\n    Hz  " + "  ".join(f"{Path(f).stem[:14]:>14}" for f in o.files))
    norm = [c - 10 * np.log10(np.nansum(10 ** (c / 10))) for c in cols]
    for i, hz in enumerate(BANDS):
        print(f"{hz:7.0f} " + "  ".join(f"{n[i]:14.1f}" for n in norm))
    if o.png:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        fig, ax = plt.subplots(len(o.files), 1, figsize=(14, 4.2 * len(o.files)), squeeze=False)
        for q, f in zip(ax[:, 0], o.files):
            x, sr = load(f, o.a, o.b)
            m = x[:, [0, 1, 2]].sum(1) if x.shape[1] == 6 else x.mean(1)
            fr, t, s = signal.spectrogram(m, sr, nperseg=4096, noverlap=3072, window="hann")
            d = 10 * np.log10(s + 1e-14)
            q.pcolormesh(t, fr, d, vmin=np.percentile(d, 99.7) - 75, vmax=np.percentile(d, 99.9), cmap="magma", shading="auto")
            q.set_yscale("symlog", linthresh=200)
            q.set_ylim(15, 16000)
            q.set_title(Path(f).name)
        fig.tight_layout()
        fig.savefig(o.png, dpi=80)
