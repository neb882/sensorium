"""Colour suppression: colours look greyer and darker.

Built to https://effectindex.com/effects/colour-suppression. The entry says colours become darker, less saturated
and harder to tell apart, and at higher levels the view can look black and white. Both are built. The entry
names antipsychotics as the usual cause. In a ketamine profile the source for this effect is the first reference
video's measurement (docs/REFERENCES.md), not the entry.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


@register
class ColourSuppression(Effect):
    name = "colour-suppression"
    title = "Faded colour"
    summary = "Every colour moves toward the grey of the same luminance, and the picture gets darker."
    params = (
        Param(
            "greyness",
            0.0,
            1.0,
            0.0,
            "Each colour moves this share of the way to the grey of its own luminance, in linear light. "
            "At 1 the picture is black and white.",
            strength=True,
        ),
        Param(
            "darkening",
            0.0,
            0.8,
            0.0,
            "The luminance of every pixel is multiplied by 1 minus this, in linear light, with its colour "
            "kept.",
            strength=True,
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        greyness, darkening = values["greyness"], values["darkening"]
        if greyness == 0.0 and darkening == 0.0:
            return frame
        linear = srgb_to_linear(frame)
        grey = (linear @ LUMINANCE)[..., None]
        # Moving along the line to the grey of the same luminance keeps luminance. The channels then all scale
        # together, so darkening keeps the ratio between them.
        linear = (grey + (linear - grey) * (1.0 - greyness)) * (1.0 - darkening)
        return np.clip(linear_to_srgb(linear), 0.0, 1.0)
