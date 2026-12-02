"""Prints what the Python's cells give for a block of points, as JSON:
cells_values.py seed scatter share u0 v0 step_u step_v width height prints, for the points
(u0 + x * step_u, v0 + y * step_v), x across a row of `width` and y down `height`, row by row, each list in that order:
{"i", "j": the nearest centre's name, "cu", "cv": its place, "d1", "d2": the distances to the nearest and the second
nearest of the nine searched, "on": 1 for a cell that mirrors, "weight": the cell's weight}. These are `centres`,
`cell_on` and `cell_weight` of sensorium/effects/symmetrical_texture_repetition.py with the numbers it is given. The
browser tests hold the page's own shader text (web/lib/cells-glsl.js) to them."""

import json
import sys

import numpy as np

from sensorium.effects.symmetrical_texture_repetition import cell_on, cell_weight, centres


def run(argv):
    seed, scatter, share = int(argv[0]), float(argv[1]), float(argv[2])
    u0, v0, step_u, step_v = (float(v) for v in argv[3:7])
    width, height = int(argv[7]), int(argv[8])
    u = np.broadcast_to(u0 + np.arange(width)[None, :] * step_u, (height, width))
    v = np.broadcast_to(v0 + np.arange(height)[:, None] * step_v, (height, width))
    cu, cv, i, j, d1, d2 = centres(u, v, seed, scatter)
    on = cell_on(i, j, seed, share)
    weight = cell_weight(d1, d2, on)
    flat = lambda a: [float(x) for x in np.asarray(a).ravel()]
    return json.dumps(
        {"i": flat(i), "j": flat(j), "cu": flat(cu), "cv": flat(cv), "d1": flat(d1), "d2": flat(d2), "on": flat(on), "weight": flat(weight)}
    ) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
