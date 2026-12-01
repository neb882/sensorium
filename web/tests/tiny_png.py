"""Writes a small picture of the given pixels, left to right: tiny_png.py out.png width 255,0,0 128,128,128 ...
The browser tests use it to make pictures of awkward colours for the Python renderer to render."""

import sys

import numpy as np

from sensorium import io

target, width, *pixels = sys.argv[1:]
rgb = np.array([[int(v) for v in pixel.split(",")] for pixel in pixels], dtype=np.uint8)
io.write_image(target, rgb.reshape(-1, int(width), 3))
