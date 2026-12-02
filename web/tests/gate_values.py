"""Prints the Python's texture gate for a picture, as JSON: gate_values.py picture.png prints {"width", "height", "gate":
[...]} with the gate (`texture_gate` of sensorium/effects/symmetrical_texture_repetition.py, from the relative
luminance of the picture in linear light) of each pixel, row by row. The browser tests hold the page's four passes to
it."""

import json
import sys

import numpy as np
from PIL import Image

from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects.symmetrical_texture_repetition import texture_gate


def run(argv):
    frame = np.asarray(Image.open(argv[0]).convert("RGB"), dtype=np.float64) / 255.0
    gate = texture_gate(srgb_to_linear(frame) @ LUMINANCE, frame.shape[0])
    return json.dumps({"width": frame.shape[1], "height": frame.shape[0], "gate": [float(g) for g in gate.ravel()]}) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
