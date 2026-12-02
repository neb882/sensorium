"""Prints the hash and the grain value that visual noise's Python gives for a block of cells, as JSON:
hash_values.py cx cy n seed k [width height] prints {"hashes": [...], "values": [...]} for the cells
(cx + x, cy + y), x across a row of `width` and y down `height`, row by row. The browser tests compare the page's
arithmetic with it."""

import json
import sys

import numpy as np

from sensorium.effects.visual_noise import grain_hash, grain_value


def run(argv):
    cx, cy, n, seed, k = (int(v) for v in argv[0:5])
    width, height = (int(argv[5]), int(argv[6])) if len(argv) > 6 else (1, 1)
    columns = (cx + np.arange(width))[None, :]
    rows = (cy + np.arange(height))[:, None]
    hashes = np.broadcast_to(grain_hash(columns, rows, n, seed, k), (height, width))
    values = np.broadcast_to(grain_value(columns, rows, n, seed, k), (height, width))
    return json.dumps({"hashes": [int(h) for h in hashes.ravel()], "values": [float(v) for v in values.ravel()]}) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
