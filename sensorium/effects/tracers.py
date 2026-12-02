"""Tracers: moving objects leave trails behind them, as in a long-exposure photograph.

Built to https://effectindex.com/effects/tracers. The trails take the colour of the object that made them. The
entry has four levels: nearly transparent and quickly gone, distinct and partly transparent, nearly opaque and
lasting seconds, and a whole view that smears at any movement. The first three come from the two parameters
here, and how the levels map to them is a guess. Not built yet: trails in a colour of their own (the entry
says they can have one), and the fourth level's smear when the eye moves.

How it works. The effect keeps two pictures in linear light. The ground is what each place usually looks like:
it moves toward each frame, halving its distance every GROUND_HALF_LIFE seconds. The trail holds what stood
out from the ground a moment ago, and its distance from the ground halves every `persistence` seconds. For each
pixel, with its three channels taken together, the trail keeps its faded value if that is further from the
ground than the frame is, and otherwise becomes the frame. An object that arrives stands out from the ground
more than the old trail does, so it shows as it is. An object that leaves stays in the trail and fades back to
the ground, whether it was brighter or darker than the ground. Where the trail kept its faded value, the output
is the frame with the trail laid over it at the chosen opacity. Everywhere else the output is the input frame
itself, so a pixel that has been still is never touched.

Known limits, neither of them covered in this build. A thing that stands in the first frame is taken for the
ground, so it leaves no trail from that first place. When the camera moves, everything stands out from the
ground and everything trails.

A still picture has no movement, so with no frame rate the frame comes back unchanged.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register

# The seconds the ground takes to move halfway to what the frames show. A guess: long enough that a moving
# object is not taken for ground, short enough that a changed scene settles within a few seconds.
GROUND_HALF_LIFE = 4.0


@register
class Tracers(Effect):
    name = "tracers"
    title = "Trails"
    summary = "Things that move leave a fading trail of their own colour behind them."
    params = (
        Param(
            "opacity",
            0.0,
            1.0,
            0.0,
            "How solid the trail looks over the picture: at 0 there is none, at 1 the trail shows at its full strength.",
            strength=True,
        ),
        Param(
            "persistence",
            0.05,
            5.0,
            0.5,
            "The seconds a trail takes to fade halfway back to the ground.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.ground: np.ndarray | None = None  # linear light, the size of the frame
        self.trail: np.ndarray | None = None

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        fps = self.context.fps
        if fps is None:
            return frame
        linear = srgb_to_linear(frame)
        if self.ground is None:
            self.ground, self.trail = linear, linear
            return frame
        seconds = 1.0 / fps
        ground = self.ground + (linear - self.ground) * (1.0 - 0.5 ** (seconds / GROUND_HALF_LIFE))
        faded = ground + (self.trail - ground) * 0.5 ** (seconds / values["persistence"])
        # Per pixel, all three channels together: is the faded trail further from the ground than the frame?
        kept = ((faded - ground) ** 2).sum(axis=-1) > ((linear - ground) ** 2).sum(axis=-1)
        self.ground = ground
        self.trail = np.where(kept[..., None], faded, linear)
        if values["opacity"] == 0.0 or not kept.any():
            return frame
        shown = np.clip(linear + values["opacity"] * (self.trail - linear), 0.0, 1.0)
        return np.where(kept[..., None], linear_to_srgb(shown), frame)
