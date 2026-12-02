"""Writes a picture for the tests of symmetrical texture repetition in the page (WB-12):
symmetry_pictures.py halves out.png width height  a picture that is flat grey (128) in its left half and noise in its
                                                  right half (pseudo-random from a fixed seed)
symmetry_pictures.py big out.png width height     the synthetic scene enlarged to that size, with noise laid over a
                                                  band along its right edge and a band along its bottom edge, so that
                                                  the texture gate's boxes meet the frame's edge on rough ground
Nothing here is a photograph: the pictures are made of the synthetic scene and of random numbers."""

import numpy as np
from PIL import Image

from sensorium import synth


def run(argv):
    kind, out, width, height = argv[0], argv[1], int(argv[2]), int(argv[3])
    rng = np.random.default_rng(12)
    if kind == "halves":
        picture = np.full((height, width, 3), 128, np.uint8)
        half = width // 2
        picture[:, half:] = rng.integers(0, 256, (height, width - half, 3), dtype=np.uint8)
    elif kind == "big":
        scene = Image.fromarray(synth.scene(640, 360)).resize((width, height), Image.BICUBIC)
        picture = np.asarray(scene, dtype=np.float64)
        rough = np.zeros((height, width), bool)
        rough[:, int(width * 0.9):] = True
        rough[int(height * 0.9):, :] = True
        picture = np.where(rough[..., None], picture + rng.normal(0.0, 24.0, picture.shape), picture)
        picture = np.clip(np.rint(picture), 0, 255).astype(np.uint8)
    else:
        raise ValueError(f"unknown kind {kind!r}")
    Image.fromarray(picture).save(out)
    return ""
