"""Visual haze: the air looks filled with smoke, fog or haze.

Built to https://effectindex.com/effects/visual-haze. The entry says the surroundings look as if shrouded in
smoke, fog or haze, from barely visible to so thick that it is hard to see. One even veil of a single grey is
laid over the whole frame, in linear light.

Not built yet: real fog is thicker over far things than near ones, and smoke moves. Here the veil is even and
still, because the renderer has no depth for a frame and the effect keeps no state between frames.

The entry names psychedelics, deliriants and cannabinoids as the usual cause. In a ketamine profile the source
for this effect is the first reference video's ketamine state (docs/REFERENCES.md), not the entry.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


@register
class VisualHaze(Effect):
    name = "visual-haze"
    title = "Haze"
    summary = "An even grey veil lies over the whole picture, and what is behind it fades and loses contrast."
    params = (
        Param(
            "density",
            0.0,
            0.9,
            0.0,
            "The share of every pixel that is veil, in linear light. At 0 there is none. At 0.9 the picture "
            "is a tenth of what it was, with its contrast cut by the same amount.",
            strength=True,
        ),
        Param(
            "lightness",
            0.0,
            1.0,
            0.7,
            "The veil's grey, as an sRGB-encoded value. A low value is dark smoke and a high one is bright "
            "fog. It changes nothing while density is 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        density = values["density"]
        if density == 0.0:
            return frame
        veil = srgb_to_linear(np.float64(values["lightness"]))
        linear = srgb_to_linear(frame) * (1.0 - density) + veil * density
        return np.clip(linear_to_srgb(linear), 0.0, 1.0)
