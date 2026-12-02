"""Prints a picture as the Python renderer reads it: width and height as two little-endian 32-bit numbers, then the
RGB bytes. The browser tests use it to compare the page's pixels with the reference's."""

import struct
import sys

from sensorium import io


def run(argv):
    picture = io.read_image(argv[0])
    height, width, _ = picture.shape
    return struct.pack("<II", width, height) + picture.tobytes()


if __name__ == "__main__":
    sys.stdout.buffer.write(run(sys.argv[1:]))
