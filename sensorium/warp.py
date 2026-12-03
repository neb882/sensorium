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


def _mirrored(v: np.ndarray, last: float) -> np.ndarray:
    """A coordinate folded back into 0 to `last` as a mirror at each end would show it: -3 reads 3, and
    `last + 3` reads `last - 3`. It folds as many times as it takes."""
    if last <= 0:
        return np.zeros_like(v)
    v = np.mod(v, 2.0 * last)
    return np.where(v > last, 2.0 * last - v, v)


def sample(picture: np.ndarray, x: np.ndarray, y: np.ndarray, edge: str = "repeat") -> np.ndarray:
    """Read `picture` (height by width by channels) at the points (x, y), in pixels from the top left.

    `x` and `y` have the shape of the output. A point between pixels gets the mix of the four around it, by
    how close each is. Nothing comes out black at the borders. A point outside the picture gets, with `edge`
    "repeat", the nearest edge pixel, and with `edge` "mirror", the picture as a mirror standing on that edge
    would show it. Repeating draws streaks where a whole part of the picture is shifted past its edge;
    mirroring fills that part with picture. The mixing is done on the numbers as given: pass linear light if
    the mix should be of light.
    """
    height, width = picture.shape[:2]
    if edge == "mirror":
        x, y = _mirrored(np.asarray(x, dtype=np.float64), width - 1.0), _mirrored(np.asarray(y, dtype=np.float64), height - 1.0)
    elif edge != "repeat":
        raise ValueError(f"edge is 'repeat' or 'mirror', not {edge!r}")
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


# How far beyond the frame's edge a read still counts in part, as a part of the fitted height (`span` in
# sensorium/effects/nystagmus.py), and never under one pixel. Guessed (FX-38).
FEATHER = 0.01


def inside(x: np.ndarray, y: np.ndarray, height: int, width: int, feather: float) -> np.ndarray:
    """How much a read at (x, y) counts, 0 to 1, for an effect that drops what lies beyond the frame instead of
    reading it mirrored (FX-38, fault 4): 1 anywhere inside the frame (out to the centres of its outer pixels),
    falling evenly to 0 at `feather` pixels beyond it. A copy of the picture shifted past the edge then ends there,
    softly over the feather, with no strip of mirrored picture, and a read inside the frame is not touched."""
    r = np.minimum(np.minimum(x, width - 1.0 - x), np.minimum(y, height - 1.0 - y))
    return np.clip(1.0 + r / feather, 0.0, 1.0)
