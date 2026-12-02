"""Prints the Python's contrast curve (`curve` in sensorium/effects/contrast.py) at the 32-bit inputs the page's test
hands its shader, as JSON: contrast_curve.py AMOUNT PIVOT prints {"inputs": [...], "curve": [...]}.

The inputs are i / 4095 for i from 0 to 4095, then the pivots of the test, 0.2, 0.5 and 0.8, each rounded to a 32-bit
float, as the test's picture holds them. The curve is worked out on those inputs, as 64-bit numbers, at AMOUNT and
PIVOT as given (64-bit), which is what the Python effect is handed."""

import json
import sys

import numpy as np

from sensorium.effects.contrast import curve


PIVOTS = (0.2, 0.5, 0.8)


def inputs():
    ramp = np.arange(4096, dtype=np.float64) / 4095.0
    return np.concatenate([ramp, np.asarray(PIVOTS, dtype=np.float64)]).astype(np.float32)


def run(argv):
    amount, pivot = float(argv[0]), float(argv[1])
    held = inputs()
    out = curve(held.astype(np.float64), amount, pivot)
    return json.dumps({"inputs": [float(v) for v in held], "curve": [float(v) for v in out]}) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
