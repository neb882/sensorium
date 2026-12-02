"""Perspective distortion: the room leans and stretches, as if the walls were not where they are.

Built to https://effectindex.com/effects/perspective-distortion (things look larger or smaller, nearer or farther,
than they are) and to one maker's ketamine room as reply 032 measured it (`docs/exchange/032-how-the-new-references-
were-made.reply.md`, Part A, gap 9, and effect 9.2): after a minute of stillness the far wall stretches downward by
12.4 percent about a line near a quarter of the height from the top, and its corner sways sideways by about 0.017 of
the width, once every 7 to 20 seconds. Those are one video's figures. Standing of the ranges and the defaults: guessed.

How it works. The whole frame is moved by one homography, worked out in parts of the frame: a point (u, v), with u
the part of the width from the left and v the part of the height from the top (u = x / (width - 1), v = y / (height -
1)), goes to the point the three steps below give, in this order:

1. `keystone` k, a wall seen from below: the top edge is made narrower than the bottom by the share k, about the
   middle of the width, as a perspective does it. With d = 1 - k * v, the point goes to
   u = 1/2 + (1 - k) * (u - 1/2) / d and v = (1 - k) * v / d. The top and bottom rows stay where they are, and the
   rows between them are drawn closer together toward the narrow edge.
2. `lean` l, a shear: u moves by l * (1 - v). The top row moves sideways by l times the width and the bottom row
   stays.
3. `stretch` s, about the level line at `anchor` a: v goes to a + (v - a) * (1 + s). A point on the line stays on it,
   and every other point moves away from it by s times its distance from it.

Each pixel of the output reads the picture at the point that goes to it. That read is the three steps undone, in
the other order, worked out by hand so that it is additions, multiplications and divisions only: v' = a + (v - a) /
(1 + s); u' = u - l * (1 - v'); then with e = 1 - k + k * v', the point is (1/2 + (u' - 1/2) / e, v' / e). The read is
in linear light, and a point outside the frame reads it as a mirror standing on that edge would show it, so the
picture never comes out black at its borders.

The effect holds no state and does not move by itself. A profile's waves make it breathe, as the copies of
`double-vision` wander by waves alone (`tests/test_double_vision_wander.py`).

What it leaves out. The entry's four kinds of distortion (larger or smaller, nearer or farther) are about how near
things seem, which a single flat picture cannot show: this effect only bends the frame as a whole. Nothing in it
knows where the walls of a room are. The bend is the same for every picture.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.warp import grid, sample


def source(u: np.ndarray, v: np.ndarray, stretch: float, anchor: float, lean: float, keystone: float):
    """The point of the picture, in parts of the frame, that the homography moves to (u, v)."""
    v1 = anchor + (v - anchor) / (1.0 + stretch)
    u1 = u - lean * (1.0 - v1)
    e = 1.0 - keystone + keystone * v1
    return 0.5 + (u1 - 0.5) / e, v1 / e


@register
class PerspectiveDistortion(Effect):
    name = "perspective-distortion"
    title = "Room leans and stretches"
    summary = "The whole frame is bent by one perspective: stretched up and down about a level line, leant sideways and narrowed at the top."
    params = (
        Param(
            "stretch",
            -0.15,
            0.15,
            0.0,
            "How much taller the picture is made about the level line at `anchor`, as a share of its height: 0.1 makes "
            "it 10 percent taller, so that everything below the line moves down and everything above it moves up. "
            "Below 0 the picture is made shorter.",
            strength=True,
        ),
        Param(
            "anchor",
            0.0,
            1.0,
            0.25,
            "Where the level line that `stretch` works about lies, as a part of the height from the top. It moves "
            "nothing on its own.",
        ),
        Param(
            "lean",
            -0.03,
            0.03,
            0.0,
            "How far the top edge moves sideways against the bottom edge, as a part of the width: to the right above "
            "0 and to the left below it. The rows between move by less the lower they are, and the bottom row stays.",
            strength=True,
        ),
        Param(
            "keystone",
            -0.1,
            0.1,
            0.0,
            "How much narrower the top edge is made than the bottom, as a share of the width, as a wall looks from "
            "below. Below 0 the top is made wider than the bottom.",
            strength=True,
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        stretch, lean, keystone = values["stretch"], values["lean"], values["keystone"]
        if stretch == 0.0 and lean == 0.0 and keystone == 0.0:
            return frame
        height, width = frame.shape[:2]
        x, y = grid(height, width)
        across, down = max(width - 1.0, 1.0), max(height - 1.0, 1.0)
        u, v = source(x / across, y / down, stretch, values["anchor"], lean, keystone)
        linear = srgb_to_linear(frame)
        return np.clip(linear_to_srgb(sample(linear, u * across, v * down, edge="mirror")), 0.0, 1.0)
