"""Prints the hash and the grain value that visual noise's Python gives for a block of cells, as JSON:
hash_values.py cx cy n seed k [width height] prints {"hashes": [...], "values": [...]} for the cells
(cx + x, cy + y), x across a row of `width` and y down `height`, row by row. The browser tests compare the page's
arithmetic with it."""

import json
import sys

import numpy as np

from sensorium.effects.visual_noise import grain_hash, grain_value

cx, cy, n, seed, k = (int(v) for v in sys.argv[1:6])
width, height = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (1, 1)
columns = (cx + np.arange(width))[None, :]
rows = (cy + np.arange(height))[:, None]
hashes = np.broadcast_to(grain_hash(columns, rows, n, seed, k), (height, width))
values = np.broadcast_to(grain_value(columns, rows, n, seed, k), (height, width))
print(json.dumps({"hashes": [int(h) for h in hashes.ravel()], "values": [float(v) for v in values.ravel()]}))
