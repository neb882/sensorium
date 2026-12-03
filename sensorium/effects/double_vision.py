"""Double vision: the view is seen twice over, as when the eyes are crossed.

Built to https://effectindex.com/effects/double-vision. The picture is shown as two copies, held apart by a
set distance and mixed in linear light. The copies stand still: copies that sway or wander over time are not
built yet. The entry's three levels (subtle at the first, fine detail lost at the second, large things lost too at
the third) are not built as levels. A larger separation is the only way this effect reaches them, and no rating
says which separation matches which level. The entry also says the effect goes away with one eye closed. That
is not built, since a picture has no eye to close.

At the frame's edge (FX-38, fault 4). Where a copy would read beyond the frame there is no picture to show, so that
copy drops out and the other one carries the pixel alone: each copy's share is scaled by how far beyond the frame its
read lies (`inside` in `sensorium/warp.py`: whole inside, falling to nothing over `FEATHER` of the fitted height past
the edge), and the two shares are made to
add up to one again. Until FX-38 a read beyond the edge took the picture as a mirror on the edge shows it, which drew a
folded strip along the border at large separations (0.075 of the height on each side at the top of the range). Before
that the edge pixel was repeated, which drew a streaked band. Where neither copy reads inside the frame (only on a frame
far taller than it is wide) the pixel is the input's own.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.warp import FEATHER, grid, inside, sample


@register
class DoubleVision(Effect):
    name = "double-vision"
    title = "Double vision"
    summary = "The picture is shown as two copies held apart, as when the eyes are crossed."
    params = (
        Param(
            "separation",
            0.0,
            0.15,
            0.0,
            "The distance between the two copies, as a fraction of the picture's height. Raising it pulls the "
            "copies further apart, so that fine detail runs into its own copy and then larger things do too.",
            strength=True,
        ),
        Param(
            "angle",
            -90.0,
            90.0,
            0.0,
            "The direction the copies part in, in degrees. 0 parts them sideways and 90 parts them straight "
            "down. The first copy lies toward the right or down, the second toward the left or up. A negative "
            "angle tilts the line the other way.",
        ),
        Param(
            "balance",
            0.0,
            0.5,
            0.5,
            "The share of the light the second copy carries. At 0.5 the two copies are equal. Lowering it "
            "fades the second copy toward a ghost of the first.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        separation = values["separation"]
        if separation == 0.0:
            return frame
        height, width = frame.shape[:2]
        # Half the separation each way, in pixels. A fraction of the height looks the same at any size.
        half = 0.5 * separation * height
        angle = math.radians(values["angle"])
        dx, dy = half * math.cos(angle), half * math.sin(angle)
        share = values["balance"]
        x, y = grid(height, width)
        linear = srgb_to_linear(frame)
        # An output pixel reads the picture from where its copy's content came from: the first copy is the
        # picture moved by (dx, dy), so each pixel of it reads the picture at (x - dx, y - dy).
        first = sample(linear, x - dx, y - dy, edge="mirror")
        second = sample(linear, x + dx, y + dy, edge="mirror")
        # A copy that reads beyond the frame's edge drops out there, softly over the feather.
        feather = max(FEATHER * span(height, width), 1.0)
        a = (1.0 - share) * inside(x - dx, y - dy, height, width, feather)[..., None]
        b = share * inside(x + dx, y + dy, height, width, feather)[..., None]
        total = a + b
        # Two copies are light laid over light, so they are mixed in linear light.
        mixed = (a * first + b * second) / np.where(total > 0.0, total, 1.0)
        return np.clip(linear_to_srgb(np.where(total > 0.0, mixed, linear)), 0.0, 1.0)
