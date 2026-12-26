"""Chromatic aberration: a coloured thing splits into offset, overlapping copies of itself, red, green and blue.

Built to https://effectindex.com/effects/chromatic-aberration. The green channel stays where it is. The red
channel is the picture's red shifted one way and the blue channel is its blue shifted the opposite way, each
read in linear light. The shift is the same everywhere, or grows from nothing at the centre to its full size at
the corners, or a mix of the two.

At the frame's edge (FX-38, fault 4). Where a shifted channel would read beyond the frame there is nothing to show, so
the fringe drops out there and the channel is the input's own: the shifted channel is mixed with the input's in linear
light by how far beyond the frame its read lies (`inside` in `sensorium/warp.py`: whole inside, falling to nothing over `FEATHER` of the fitted
height, taken as below). Until FX-38 the read was mirrored at the edge, which drew a folded strip of red or blue along the borders at
large spreads.

The lengths are the same either way up (FX-108). A phone turned on its side takes the same picture with its two sides
changed about, and the shorter side stays as it was. So `spread` is a part of the shorter side, and `clear` and the
feather are parts of the fitted height of the picture laid wide, `laid_wide`. In a picture no higher than it is wide
these are the height and the fitted height. Until then `spread` was a part of the height, and an upright picture of 390
by 844 got 2.2 times the fringe of the same picture taken wide.

`clear` keeps a middle part of the frame free of fringes: inside a radius of `clear` of the fitted height (`span`, as
`nystagmus` has it, of the picture laid wide) the picture is the input, and the fringe comes in by a smooth step over the next quarter of the
fitted height, mixed with the input in linear light. Three makers of the reference videos keep the middle crisp and
fringe only toward the edges (docs/exchange/032-how-the-new-references-were-made.reply.md; described by a second
model, sizes by eye).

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
from sensorium.effects.nystagmus import span
from sensorium.warp import FEATHER, grid, inside, sample


# How far past `clear` the fringe takes to come in, as a part of the fitted height.
CLEAR_RAMP = 0.25


def laid_wide(height: int, width: int) -> float:
    """The fitted height (`span` in nystagmus.py) of the picture laid with its longer side across, in pixels: the same
    for a picture taken upright as for the same picture taken wide."""
    return span(min(height, width), max(height, width))


def clear_weight(height: int, width: int, clear: float, side: float | None = None) -> np.ndarray:
    """How much of the effect each pixel gets, height by width, 0 to 1, for a clear middle of radius `clear`.

    The radius is a part of the fitted height (`span` in nystagmus.py), measured in pixels from the frame's centre
    between pixel centres. The weight is 0 up to `clear`, then the smooth step of the distance past it over
    `CLEAR_RAMP` of the fitted height, so that it is 1 from `clear` plus `CLEAR_RAMP` outward. `side` is the length to
    take in place of the fitted height, in pixels: this effect gives `laid_wide`, and `stepped-copies` gives none.
    """
    if side is None:
        side = span(height, width)
    x, y = grid(height, width)
    distance = np.hypot(x - (width - 1) / 2.0, y - (height - 1) / 2.0)
    t = np.clip((distance - clear * side) / (CLEAR_RAMP * side), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def fade_in(own: np.ndarray, fringed: np.ndarray, weight: np.ndarray) -> np.ndarray:
    """One channel's input, `own`, and the same channel with its fringe, `fringed`, both encoded, mixed in linear
    light by `weight`: `own` itself where the weight is 0 and `fringed` itself where it is 1."""
    mixed = srgb_to_linear(own) + weight * (srgb_to_linear(fringed) - srgb_to_linear(own))
    mixed = np.clip(linear_to_srgb(mixed), 0.0, 1.0)
    return np.where(weight <= 0.0, own, np.where(weight >= 1.0, fringed, mixed))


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
            "shorter side. Raising it pulls the three copies further apart. Where `outward` is above 0 it is the "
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
            "clear",
            0.0,
            0.6,
            0.0,
            "The radius of a middle part of the frame that keeps no fringe, as a fraction of the picture's fitted "
            "height (the height of the largest 16 by 9 frame inside it, with an upright picture laid on its side). "
            "Inside it the picture is the input, exactly. The fringe comes in smoothly over the next quarter of the fitted height and is whole beyond "
            "that. At 0 there is no clear middle.",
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
        # The shift in pixels at the corners, and for the even part. A fraction of the shorter side
        # looks the same at any size, and the same in a picture taken upright as in one taken wide.
        reach = spread * min(height, width)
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
        rx, ry = (x - cx - even_x) / (1.0 + grow) + cx, (y - cy - even_y) / (1.0 + grow) + cy
        bx, by = (x - cx + even_x) / (1.0 - grow) + cx, (y - cy + even_y) / (1.0 - grow) + cy
        red = self.read(frame[..., 0], rx, ry)
        blue = self.read(frame[..., 2], bx, by)
        # Where a channel's read lies beyond the frame its fringe drops out, softly over the feather.
        side = laid_wide(height, width)
        feather = max(FEATHER * side, 1.0)
        red_weight = inside(rx, ry, height, width, feather)
        blue_weight = inside(bx, by, height, width, feather)
        clear = values["clear"]
        if clear > 0.0:
            # The clear middle takes the fringe out of the centre as well.
            weight = clear_weight(height, width, clear, side)
            red_weight, blue_weight = red_weight * weight, blue_weight * weight
        # The input's own channel where the weight is 0, the shifted channel where it is 1, and between them the two
        # mixed in linear light by the weight.
        red = fade_in(frame[..., 0], red, red_weight)
        blue = fade_in(frame[..., 2], blue, blue_weight)
        out[..., 0] = red
        out[..., 2] = blue
        return out

    @staticmethod
    def read(channel: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
        """One channel read at (x, y), mixed in linear light."""
        linear = srgb_to_linear(channel)[..., None]
        # Mirrored at the frame's edge; what is read there is given no weight (`apply`).
        return np.clip(linear_to_srgb(sample(linear, x, y, edge="mirror")[..., 0]), 0.0, 1.0)
