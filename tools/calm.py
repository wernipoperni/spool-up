"""Keeps the silent tests in the background: this computer also plays films.

Importing it puts the program and everything it starts on a third of the processor at the lowest
priority, and lets at most two tests run at once; a third one waits for its turn.
"""
import msvcrt
import os
import sys
import tempfile
import time
from pathlib import Path

import psutil

SLOTS = 2

me = psutil.Process()
count = psutil.cpu_count()
me.cpu_affinity(list(range(count - max(2, count // 3), count)))
me.nice(psutil.IDLE_PRIORITY_CLASS)


def turn():
    """Takes one of the slots and keeps it until the program ends."""
    told = False
    while True:
        for k in range(SLOTS):
            f = open(Path(tempfile.gettempdir()) / f"spoolup_test_{k}.lock", "w")
            try:
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
                return f
            except OSError:
                f.close()
        if not told:
            print("waiting for another test to finish, the computer is in use", file=sys.stderr, flush=True)
            told = True
        time.sleep(0.5)


if "SPOOLUP_TURN" not in os.environ:  # a program started by a test shares its slot
    held = turn()
    os.environ["SPOOLUP_TURN"] = "1"
