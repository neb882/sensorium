"""Magnification: the picture is enlarged about its centre, so that things look closer and the outer part of the
frame is lost past its edges.

Built to https://effectindex.com/effects/magnification (distant details look closer and enlarged) and to
docs/REFERENCES.md, "How the footage is moved", where the first reference video's mescaline state is enlarged
steadily and its ketamine state swells slowly. Standing of the strengths anyone gives it: guessed. Nobody has rated
them.

How it works. The pixel at (x, y) of the output reads the picture at cx + (x - cx) / (1 + zoom * widen) across and
cy + (y - cy) / (1 + zoom) up and down, where (cx, cy) is the frame's centre, ((width - 1) / 2, (height - 1) / 2), in
linear light. A read of an enlargement never falls outside the frame. A `zoom` of 0.1 makes everything 10 percent
larger, and the outer part of the picture that this pushes past the edges is lost. At `widen` 1 the enlargement is
even; above 1 the picture is enlarged more sideways than up and down, and below 1 less.

Why `widen`. In the first reference video both states that are enlarged are enlarged more sideways than up and down
(docs/REFERENCES.md, "How the footage is moved", measured from the files): the ketamine state by 3.5 percent sideways
against 2.6 percent up and down at 8 seconds, a `widen` of about 1.35, and the deliriant state by 5.6 against 3.7
percent at 14 seconds, about 1.5. These are one video's figures. Standing of the range and the default: guessed.

What it leaves out. The entry also speaks of detail that is made up as the view closes in. This effect makes up
nothing: it only spreads the pixels the picture has, so an enlarged picture is softer, and the more it is
enlarged the softer it is. The centre of the enlargement cannot be moved yet, and neither can an enlargement that
swells and settles by itself: a profile can put a slow wave on `zoom`, and that is the only way it changes over time.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.warp import grid, sample


@register
class Magnification(Effect):
    name = "magnification"
    title = "Enlargement"
    summary = "The picture is enlarged about its centre, so that things look closer and the outer part is lost."
    params = (
        Param(
            "zoom",
            0.0,
            0.5,
            0.0,
            "How much larger everything is made, as a fraction of its size: 0.1 makes it 10 percent larger. "
            "Raising it enlarges the picture further about its centre, loses more of its outer part past the "
            "frame's edges and makes what is left softer.",
            strength=True,
        ),
        Param(
            "widen",
            0.5,
            2.0,
            1.0,
            "How much more the picture is enlarged sideways than up and down: sideways it is made 1 + zoom * widen "
            "times its size, up and down 1 + zoom. Raising it above 1 stretches the picture sideways and loses more "
            "of its left and right; at 1 the enlargement is even.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        zoom, widen = values["zoom"], values["widen"]
        if zoom == 0.0:
            return frame
        height, width = frame.shape[:2]
        cx, cy = (width - 1) / 2.0, (height - 1) / 2.0
        x, y = grid(height, width)
        # Each output pixel reads the picture nearer the centre than itself, by the share 1 / (1 + zoom * widen)
        # across and 1 / (1 + zoom) up and down. At `widen` 1, `zoom * widen` is `zoom` to the last bit.
        # The clip holds a read that rounding put a hair outside the frame.
        px = np.clip(cx + (x - cx) / (1.0 + zoom * widen), 0.0, width - 1.0)
        py = np.clip(cy + (y - cy) / (1.0 + zoom), 0.0, height - 1.0)
        linear = srgb_to_linear(frame)
        out = linear_to_srgb(sample(linear, px, py))
        # Changing to linear light and back, and mixing, are each off by a rounding in the last bit or two. A mix
        # of pixels cannot lie outside them, so the result is held between the pixels it was read from. A flat
        # frame then stays flat to the last bit, and a read that lands on a pixel gives that pixel back.
        x0, y0 = np.floor(px).astype(np.intp), np.floor(py).astype(np.intp)
        x1 = np.where(px > x0, np.minimum(x0 + 1, width - 1), x0)
        y1 = np.where(py > y0, np.minimum(y0 + 1, height - 1), y0)
        around = (frame[y0, x0], frame[y0, x1], frame[y1, x0], frame[y1, x1])
        low, high = np.minimum.reduce(around), np.maximum.reduce(around)
        return np.clip(out, low, high)
