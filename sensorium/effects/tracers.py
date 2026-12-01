"""Tracers: moving objects leave trails behind them, as in a long-exposure photograph.

Built to https://effectindex.com/effects/tracers. The trails take the colour of the object that made them. The
entry has four levels: nearly transparent and quickly gone, distinct and partly transparent, nearly opaque and
lasting seconds, and a whole view that smears at any movement. The first three come from the two parameters
here, and how the levels map to them is a guess. Not built yet: trails in a colour of their own (the entry
says they can have one), and the fourth level's smear when the eye moves.

How it works. The effect keeps one trail picture, in linear light. Each frame, the trail falls toward the
frame at a rate set in seconds, and it never falls below the frame. The trail is brighter than the frame only
where something bright was there a moment ago, which is how a long exposure gathers light, and that gives the
trail its shape. The output is the frame with the trail laid over it at the chosen opacity. Where the trail is
not brighter than the frame, the output is the frame as it came in, so a still part of the picture is never
touched and an object is never covered by its own trail.

Known limit. A dark object moving over a bright ground leaves no trail, because the trail only holds light
that was brighter than what is there now. The ground's own fading light instead veils the dark object's wake.
The entry describes trails in the object's own colour, whatever the ground. This build covers the bright-on-dark
case only.

A still picture has no movement, so with no frame rate the frame comes back unchanged.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


@register
class Tracers(Effect):
    name = "tracers"
    summary = "Bright things that move leave a fading trail of their own colour behind them."
    params = (
        Param(
            "opacity",
            0.0,
            1.0,
            0.0,
            "How solid the trail looks over the picture: at 0 there is none, at 1 the trail shows at its full brightness.",
            strength=True,
        ),
        Param(
            "persistence",
            0.05,
            5.0,
            0.5,
            "The seconds a trail takes to fade to half of its brightness above the picture.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.trail: np.ndarray | None = None  # linear light, the size of the frame

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        fps = self.context.fps
        if fps is None:
            return frame
        linear = srgb_to_linear(frame)
        if self.trail is None:
            self.trail = linear
            return frame
        # The trail's excess over the frame halves every `persistence` seconds, however many frames that is.
        fade = 0.5 ** (1.0 / (fps * values["persistence"]))
        held = np.maximum(self.trail - linear, 0.0) * fade
        self.trail = linear + held
        if values["opacity"] == 0.0:
            return frame
        shown = np.minimum(linear + values["opacity"] * held, 1.0)
        # Only a channel the trail actually lifted is converted back, so everything else is the input itself.
        return np.where(shown != linear, linear_to_srgb(shown), frame)
