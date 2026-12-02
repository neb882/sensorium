"""The block luminance of sensorium.flash for the browser tests of the page's own (WB-09), printed as JSON.

    blocks.py png FILE             the 18 by 32 blocks of a picture file, as a flat list of 576 numbers, rows first
    blocks.py raw FILE W H         the same for raw RGBA bytes (alpha dropped), as the page returns a frame
    blocks.py make KIND W H FILE   writes a synthetic test picture, KIND chart or scene, at that size
"""

import json
import sys

import numpy as np

from sensorium import flash, io, synth

mode, *args = sys.argv[1:]
if mode == "png":
    print(json.dumps(flash.block_luminance(io.read_image(args[0])).ravel().tolist()))
elif mode == "raw":
    path, width, height = args[0], int(args[1]), int(args[2])
    rgba = np.fromfile(path, dtype=np.uint8).reshape(height, width, 4)
    print(json.dumps(flash.block_luminance(np.ascontiguousarray(rgba[..., :3])).ravel().tolist()))
elif mode == "make":
    kind, width, height, path = args[0], int(args[1]), int(args[2]), args[3]
    io.write_image(path, {"chart": synth.chart, "scene": synth.scene}[kind](width, height))
else:
    raise SystemExit(f"unknown mode {mode}")
