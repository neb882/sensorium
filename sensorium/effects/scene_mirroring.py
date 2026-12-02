"""Scene mirroring: one side of the picture is shown again, mirrored, on the other side of a line down the middle.

The Effect Index has no entry for the whole scene folded about a line, so the effect takes a plain name. Its entry
for textures mirrored over their own surface, https://effectindex.com/effects/symmetrical-texture-repetition, is
the nearest, and `symmetrical-texture-repetition` builds that one in small cells. This is built to the reference
videos: four makers fold the real scene, or a pattern that fills the frame, left to right, softly, and two of them
go on to fold it top to bottom as well (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B,
videos 10, 11 and 17, and "Effects that two or more makers built the same way", item 4).

How it works. A fold line stands upright in the frame. On one side of it the picture is kept. On the other side
each pixel is mixed with the pixel the same distance from the line on the kept side, in linear light. The mix is
whole near the line and fades smoothly to nothing `reach` away from it, so the mirrored part melts into the real
scene instead of ending at an edge. `four` adds a second fold about a level line through the middle, the top
shown again below it, which gives a picture alike in all four quarters.

Nothing here moves by itself: the same frame gives the same fold at any time. A profile can make the fold come
and go with a wave on `amount`.

Not built yet: a fold line that leans, more than two folds (a kaleidoscope of six or eight), and a fold that
follows a thing in the picture.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.warp import sample


def fold_weight(distance: np.ndarray, reach: float) -> np.ndarray:
    """How much of the mirrored picture a pixel takes, 0 to 1, from its distance to the fold line as a part of
    the fitted height: whole up to half of `reach`, then falling smoothly to nothing at `reach`."""
    s = np.clip((reach - distance) / (0.5 * reach), 0.0, 1.0)
    return s * s * (3.0 - 2.0 * s)


def fold(linear: np.ndarray, line: float, keep_low: bool, weight_scale: float, reach: float, unit: float,
         axis: int) -> np.ndarray:
    """`linear` with the side of `line` that is not kept mixed with the kept side's mirror image. `axis` 1 folds
    left to right about an upright line at x = `line`, and 0 top to bottom about a level line at y = `line`.
    `keep_low` keeps the side with the smaller coordinates. `unit` is the fitted height in pixels."""
    height, width = linear.shape[:2]
    along = np.arange(width if axis == 1 else height, dtype=np.float64)
    away = along - line
    far = away > 0.0 if keep_low else away < 0.0
    weight = np.where(far, weight_scale * fold_weight(np.abs(away) / unit, reach), 0.0)
    if not weight.any():
        return linear
    source = 2.0 * line - along
    if axis == 1:
        x, y = np.meshgrid(source, np.arange(height, dtype=np.float64))
        w = weight[None, :, None]
    else:
        x, y = np.meshgrid(np.arange(width, dtype=np.float64), source, indexing="xy")
        w = weight[:, None, None]
    mirrored = sample(linear, x, y, edge="mirror")
    return linear * (1.0 - w) + mirrored * w


@register
class SceneMirroring(Effect):
    name = "scene-mirroring"
    title = "The scene mirrored"
    index_entry = False
    built_to = (
        "docs/exchange/032-how-the-new-references-were-made.reply.md: the soft left-right fold of the scene in "
        "reference videos 10, 11 and 17"
    )
    summary = "One side of the picture is shown again, mirrored, on the other side of a line down the middle."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "The share of the mirrored picture near the fold line, mixed in linear light. At 0 nothing is "
            "mirrored. At 1 the picture beside the line is the other side's mirror image and nothing else.",
            strength=True,
        ),
        Param(
            "reach",
            0.1,
            2.0,
            0.5,
            "How far from the fold line the mirror shows, as a part of the frame's fitted height (the height of "
            "the largest 16 by 9 frame that fits inside it). The mirror is whole for half of this and then fades "
            "to nothing. At 2 it covers the side of a 16 by 9 frame. It changes nothing while amount is 0.",
        ),
        Param(
            "centre",
            -0.3,
            0.3,
            0.0,
            "Where the fold line stands, as a part of the frame's width from the middle: below 0 it is to the "
            "left. It changes nothing while amount is 0.",
        ),
        Param(
            "side",
            0.0,
            1.0,
            0.0,
            "Which side is kept. Under 0.5 the left side is kept and shown again on the right. From 0.5 the "
            "right side is kept. It changes nothing while amount is 0.",
        ),
        Param(
            "four",
            0.0,
            1.0,
            0.0,
            "How much of a second fold is added, about a level line through the middle, with the top shown "
            "again below it. At 1 the four quarters of the picture near the middle are alike. It changes "
            "nothing while amount is 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        unit = span(height, width)
        linear = srgb_to_linear(frame)
        line = (width - 1) / 2.0 + values["centre"] * width
        out = fold(linear, line, values["side"] < 0.5, amount, values["reach"], unit, axis=1)
        if values["four"] > 0.0:
            out = fold(out, (height - 1) / 2.0, True, amount * values["four"], values["reach"], unit, axis=0)
        # A pixel no fold reached keeps the input's own numbers: a round trip through linear light would not
        # give them back exactly.
        changed = np.any(out != linear, axis=-1)
        result = frame.copy()
        result[changed] = np.clip(linear_to_srgb(out[changed]), 0.0, 1.0)
        return result
