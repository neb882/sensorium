"""Prints a picture as the Python renderer reads it: width and height as two little-endian 32-bit numbers, then the
RGB bytes. The browser tests use it to compare the page's pixels with the reference's."""

import struct
import sys

from sensorium import io

picture = io.read_image(sys.argv[1])
height, width, _ = picture.shape
sys.stdout.buffer.write(struct.pack("<II", width, height) + picture.tobytes())
