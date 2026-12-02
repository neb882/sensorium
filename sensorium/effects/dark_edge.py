"""Dark edge: the picture darkens toward its edges and corners, and the middle stays as it was.

The Effect Index has no entry for this, so the effect takes a plain name. It is built to docs/REFERENCES.md: the
dark edge round the frame in reference videos 1, 2, 4 and 5. Only the darkening is built. A tinted edge (the
references' is often red-brown), an edge that closes from top and bottom like eyelids, and smoke that rolls in
from the borders are not built yet.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


def weights(width: int, height: int, reach: float) -> np.ndarray:
    """How much of the darkening each pixel gets, height by width, 0 to 1.

    `rho` is a pixel's distance from the frame's centre as a share of the centre's distance to a corner: 0 at the
    centre, 1 at a corner. The weight is 0 where `rho` is at most `1 - reach` and rises smoothly to 1 at `rho` 1.
    """
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    dx, dy = x - (width - 1) / 2, y - (height - 1) / 2
    corner = np.hypot((width - 1) / 2, (height - 1) / 2)
    if corner == 0.0:  # a one-pixel frame has no edge
        return np.zeros((height, width))
    rho = np.hypot(dx, dy) / corner
    s = np.clip((rho - (1.0 - reach)) / reach, 0.0, 1.0)
    return s * s * (3.0 - 2.0 * s)


@register
class DarkEdge(Effect):
    name = "dark-edge"
    title = "Dark edge"
    index_entry = False
    built_to = "docs/REFERENCES.md: the dark edge round the frame in reference videos 1, 2, 4 and 5"
    summary = "The picture darkens toward its edges and corners, and the middle stays as it was."
    params = (
        Param(
            "darkness",
            0.0,
            1.0,
            0.0,
            "The share of the light taken away at the corners, in linear light. Every pixel is multiplied by 1 "
            "minus this times its weight, so colour is kept and only brightness falls.",
            strength=True,
        ),
        Param(
            "reach",
            0.1,
            1.0,
            0.5,
            "How far the darkening reaches in from the corners, as a share of the way to the centre. At 1 the "
            "darkening starts at the centre.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        darkness, reach = values["darkness"], values["reach"]
        if darkness == 0.0:
            return frame
        height, width = frame.shape[:2]
        weight = weights(width, height, reach)
        out = frame.copy()
        # Pixels with no weight keep the input's own numbers: a round trip through linear light would not
        # give them back exactly.
        edge = weight > 0.0
        linear = srgb_to_linear(frame[edge])
        linear = linear * (1.0 - darkness * weight[edge])[:, None]
        out[edge] = np.clip(linear_to_srgb(linear), 0.0, 1.0)
        return out
