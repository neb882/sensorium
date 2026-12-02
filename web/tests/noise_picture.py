"""Writes a picture of pseudo-random pixels, of any size: noise_picture.py out.png width height [seed]. Every pixel has
its own colour, so any change in how a picture is read shows at once. The browser tests use it for the pictures too
large to give to a script one pixel at a time."""

import sys

import numpy as np

from sensorium import io


def run(argv):
    target, width, height = argv[0], int(argv[1]), int(argv[2])
    seed = int(argv[3]) if len(argv) > 3 else 1
    picture = np.random.default_rng(seed).integers(0, 256, size=(height, width, 3), dtype=np.uint8)
    io.write_image(target, picture)
    return ""


if __name__ == "__main__":
    run(sys.argv[1:])
