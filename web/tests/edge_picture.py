"""Writes a black picture with a white line down its first column and another down its last: edge_picture.py out.png
width height. The browser tests use it to see that a shifted copy is not smeared into a band at the edge."""

import sys

import numpy as np

from sensorium import io

target, width, height = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
picture = np.zeros((height, width, 3), dtype=np.uint8)
picture[:, 0] = 255
picture[:, -1] = 255
io.write_image(target, picture)
