"""Prints the blur's kernel as the Python effect works it out, as JSON: kernel.py 0.01:192 0.05:1080 prints
{"0.01:192": {"sigma": ..., "radius": ..., "norm": ...}, ...}. Each argument is the parameter `blur` and a picture height.
The weights are divided by `norm`, which is the sum of the kernel mirrored about 0. The browser tests compare
the page's kernel with it."""

import json
import sys

from sensorium.effects.visual_acuity_suppression import gaussian_kernel, spread


def run(argv):
    out = {}
    for text in argv:
        blur, height = text.split(":")
        sigma = spread(float(blur)) * int(height)
        weights = gaussian_kernel(sigma)
        out[text] = {"sigma": sigma, "radius": len(weights) - 1, "norm": 1.0 / float(weights[0])}
    return json.dumps(out) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
