"""Moving pixels: read a picture at points that are not on its grid.

Every effect that bends, shifts, stretches or curls the picture works the same way. For each pixel of the
output it works out where in the input that pixel should come from, and reads the input there. `sample` is
that read. It uses only additions and multiplications, so it gives the same numbers on every machine.
"""

from __future__ import annotations

import numpy as np


def grid(height: int, width: int) -> tuple[np.ndarray, np.ndarray]:
    """The x and y of every pixel, each as a height by width array. Reading a picture at its own grid gives
    the picture back; an effect adds its shift to these."""
    y, x = np.mgrid[0:height, 0:width]
    return x.astype(np.float64), y.astype(np.float64)


def sample(picture: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Read `picture` (height by width by channels) at the points (x, y), in pixels from the top left.

    `x` and `y` have the shape of the output. A point between pixels gets the mix of the four around it, by
    how close each is. A point outside the picture gets the nearest edge pixel, so nothing comes out black at
    the borders. The mixing is done on the numbers as given: pass linear light if the mix should be of light.
    """
    height, width = picture.shape[:2]
    x = np.clip(x, 0.0, width - 1.0)
    y = np.clip(y, 0.0, height - 1.0)
    x0 = np.floor(x).astype(np.intp)
    y0 = np.floor(y).astype(np.intp)
    x1 = np.minimum(x0 + 1, width - 1)
    y1 = np.minimum(y0 + 1, height - 1)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]
    top = picture[y0, x0] * (1.0 - fx) + picture[y0, x1] * fx
    bottom = picture[y1, x0] * (1.0 - fx) + picture[y1, x1] * fx
    return top * (1.0 - fy) + bottom * fy
