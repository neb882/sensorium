"""Chromatic aberration: a coloured thing splits into offset, overlapping copies of itself, red, green and blue.

Built to https://effectindex.com/effects/chromatic-aberration. The green channel stays where it is. The red
channel is the picture's red shifted one way and the blue channel is its blue shifted the opposite way, each
read in linear light. The shift is the same everywhere, or grows from nothing at the centre to its full size at
the corners, or a mix of the two.

Not built yet: fringes that follow the edges of things (here a whole channel moves, whatever is in it), and
copies in colours other than red, green and blue. The entry names the red, green and blue copies as the usual
ones and says the layers can be any colour. How far the copies sit apart at each level of the effect has no
rating behind it.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.warp import grid, sample


@register
class ChromaticAberration(Effect):
    name = "chromatic-aberration"
    title = "Colour fringes"
    summary = "The red and the blue of the picture slide to opposite sides of the green, so that colours fringe."
    params = (
        Param(
            "spread",
            0.0,
            0.05,
            0.0,
            "How far the red copy and the blue copy each sit from the green one, as a fraction of the picture's "
            "height. Raising it pulls the three copies further apart. Where `outward` is above 0 it is the "
            "distance at the picture's corners.",
            strength=True,
        ),
        Param(
            "outward",
            0.0,
            1.0,
            1.0,
            "How much the copies part from the centre. At 0 they part by the same distance everywhere, along "
            "`angle`. At 1 the red copy lies away from the centre and the blue copy toward it, by a distance "
            "that grows with the distance from the centre, from nothing in the middle to `spread` at the "
            "corners. Between the two, the shift is the mix of both.",
        ),
        Param(
            "angle",
            -90.0,
            90.0,
            0.0,
            "The direction of the even part of the shift, in degrees. 0 parts the copies sideways and 90 "
            "parts them straight down. The red copy lies toward the right or down, the blue copy toward the "
            "left or up. A negative angle tilts the line the other way.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        spread = values["spread"]
        if spread == 0.0:
            return frame
        height, width = frame.shape[:2]
        outward = values["outward"]
        # The shift in pixels at the corners, and for the even part. A fraction of the height looks the same
        # at any size.
        reach = spread * height
        angle = math.radians(values["angle"])
        even_x = (1.0 - outward) * reach * math.cos(angle)
        even_y = (1.0 - outward) * reach * math.sin(angle)
        # The picture's centre, and the distance from it to a corner, both between pixel centres.
        cx, cy = (width - 1) / 2.0, (height - 1) / 2.0
        corner = max(math.hypot(width - 1, height - 1) / 2.0, 1.0)
        grow = outward * reach / corner  # the share of its distance from the centre that a point moves
        x, y = grid(height, width)
        out = frame.copy()  # the green channel is the input's own
        # A point p of the red moves to c + (p - c) * (1 + grow) + even, and a point of the blue to
        # c + (p - c) * (1 - grow) - even. Each output pixel reads the point that lands on it, so a spot
        # lands exactly the shift away from where it was.
        out[..., 0] = self.read(frame[..., 0], (x - cx - even_x) / (1.0 + grow) + cx, (y - cy - even_y) / (1.0 + grow) + cy)
        out[..., 2] = self.read(frame[..., 2], (x - cx + even_x) / (1.0 - grow) + cx, (y - cy + even_y) / (1.0 - grow) + cy)
        return out

    @staticmethod
    def read(channel: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
        """One channel read at (x, y), mixed in linear light."""
        linear = srgb_to_linear(channel)[..., None]
        # Mirrored at the frame's edge, so that a channel shifted past it is not a streak of the edge pixel.
        return np.clip(linear_to_srgb(sample(linear, x, y, edge="mirror")[..., 0]), 0.0, 1.0)
