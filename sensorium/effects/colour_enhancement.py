"""Colour enhancement: colours look brighter and more vivid.

Built to https://effectindex.com/effects/colour-enhancement. Only the vividness half is built. The entry also
says colours look brighter, and that at higher levels they can look "surreal or seemingly impossible": neither
is built yet.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


@register
class ColourEnhancement(Effect):
    name = "colour-enhancement"
    title = "Vivid colour"
    summary = "Every colour moves away from the grey of the same luminance."
    params = (
        Param(
            "vividness",
            0.0,
            2.0,
            0.0,
            "A colour far from the most vivid the screen can show moves 1 + vividness times as far from grey. "
            "One nearer to it moves by less, and one already there does not move.",
            strength=True,
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        want = values["vividness"]
        if want == 0.0:
            return frame
        linear = srgb_to_linear(frame)
        grey = (linear @ LUMINANCE)[..., None]
        away = linear - grey
        # Each channel moves in a straight line as the colour leaves grey, so how far a pixel can go before a
        # channel reaches 0 or 1 has a closed form, and it changes smoothly from one colour to the next.
        with np.errstate(divide="ignore", invalid="ignore"):
            reach = np.where(away > 0, (1 - grey) / away, np.where(away < 0, grey / -away, np.inf))
            room = np.clip(reach.min(axis=-1, keepdims=True) - 1, 0.0, 1e6)
            # A soft limit: the move approaches the room a pixel has and never jumps to it. A hard limit
            # would leave a visible crease where vivid areas stop moving.
            move = np.where(room > 0, room * np.tanh(want / room), 0.0)
        return np.clip(linear_to_srgb(grey + away * (1 + move)), 0.0, 1.0)
