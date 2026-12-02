"""Writes a black picture with a white line down its first column and another down its last: edge_picture.py out.png
width height. The browser tests use it to see that a shifted copy is not smeared into a band at the edge."""

import sys

import numpy as np

from sensorium import io


def run(argv):
    target, width, height = argv[0], int(argv[1]), int(argv[2])
    picture = np.zeros((height, width, 3), dtype=np.uint8)
    picture[:, 0] = 255
    picture[:, -1] = 255
    io.write_image(target, picture)
    return ""


if __name__ == "__main__":
    run(sys.argv[1:])
