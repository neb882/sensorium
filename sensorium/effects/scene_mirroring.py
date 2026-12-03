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

The upright fold does not move by itself: the same frame gives the same fold at any time. A profile can make
the fold come and go with a wave on `amount`.

The kaleidoscope (FX-29) is a second mode with its own strength, `kaleido`, built to the many-way folds of
reference videos 10 and 11 (reply 032, Part B, effects 10.3 and 11.3: video 10's chamber goes to four-way
symmetry, and video 11 folds its canyon into an octagonal opening framed by mirrored rock). The frame is cut into
`segments` equal wedges about a centre point (`kx`, `ky`). The wedge that `angle` points into is kept, and every
other wedge shows it again, mirrored on each wedge line. Each of the `segments` wedge lines, running out from the
centre, is a mirror, so a straight edge across the kept wedge becomes a polygon of `segments` sides (8 make the
octagon), and the picture is the same turned by `720 / segments` degrees (two wedges, the kept one and its mirror
image). A pixel reads the kept wedge at the same
distance from the centre, at the angle the folds put it, with `sample` and the mirrored edge, so the far parts of
the wedges show the frame as a mirror on its edge would. With `spin` the whole pattern turns about the centre,
clockwise on the screen above 0, while the part of the picture it reads stays the wedge `angle` points into: the
pattern is the same each time it has turned by `720 / segments` degrees. A still picture is the pattern at 0
seconds. `core` fades the kaleidoscope out near the centre. The kaleidoscope is mixed in by `kaleido` in linear
light, after the upright fold when both are on, and reads the upright fold's result.

Not built yet: a fold line that leans, a kaleidoscope that cross-fades in by itself (a profile can raise
`kaleido` with intensity or a wave), and a fold that follows a thing in the picture. Every figure is guessed.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.warp import grid, sample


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


def wedges(segments: float) -> int:
    """The number of wedges a `segments` value is read as: the nearest even whole number, a half rounded up."""
    return 2 * math.floor(segments / 2.0 + 0.5)


def turned(spin: float, seconds: float, count: int) -> float:
    """How far the pattern has turned at `seconds`, in degrees, as a part of one repeat of `720 / count` degrees:
    0 to under one repeat."""
    return math.fmod(spin * seconds, 720.0 / count) % (720.0 / count)


def kaleidoscope(linear: np.ndarray, count: int, angle: float, turn: float, kx: float, ky: float) -> np.ndarray:
    """`linear` (linear light) folded into `count` wedges about the centre point (`kx`, `ky`, parts of the width and
    height), the wedge whose middle is at `angle` degrees kept, the pattern turned by `turn` degrees. Angles are
    measured clockwise on the screen from the right: -90 is straight up."""
    height, width = linear.shape[:2]
    cx, cy = kx * (width - 1.0), ky * (height - 1.0)
    gx, gy = grid(height, width)
    dx, dy = gx - cx, gy - cy
    wedge = math.radians(360.0 / count)
    # The angle of each pixel from the middle of the kept wedge as the turned pattern stands.
    across = math.radians((angle + turn) % 360.0)
    ca, sa = math.cos(across), math.sin(across)
    theta = np.arctan2(ca * dy - sa * dx, ca * dx + sa * dy)
    # Folded into the kept wedge, -wedge / 2 to wedge / 2: the fold repeats every two wedges and mirrors on each line.
    u = np.mod(theta + 0.5 * wedge, 2.0 * wedge)
    folded = np.where(u > wedge, 2.0 * wedge - u, u) - 0.5 * wedge
    # The point read: at the pixel's distance from the centre, at the folded angle from the kept wedge's middle.
    radius = np.hypot(dx, dy)
    kept = math.radians(angle % 360.0)
    ck, sk = math.cos(kept), math.sin(kept)
    cf, sf = np.cos(folded), np.sin(folded)
    px = cx + radius * (ck * cf - sk * sf)
    py = cy + radius * (sk * cf + ck * sf)
    if turn == 0.0:
        # In the kept wedge the fold changes nothing: the pixel reads itself, exactly.
        own = np.abs(theta) <= 0.5 * wedge
        px, py = np.where(own, gx, px), np.where(own, gy, py)
    return sample(linear, px, py, edge="mirror")


def core_weight(linear: np.ndarray, core: float, kx: float, ky: float, unit: float) -> np.ndarray | float:
    """How much of the kaleidoscope each pixel takes before `kaleido`: nothing at the centre point, rising smoothly
    to whole at `core` of the fitted height from it. 1 everywhere while `core` is 0."""
    if core == 0.0:
        return 1.0
    height, width = linear.shape[:2]
    gx, gy = grid(height, width)
    s = np.clip(np.hypot(gx - kx * (width - 1.0), gy - ky * (height - 1.0)) / (core * unit), 0.0, 1.0)
    return (s * s * (3.0 - 2.0 * s))[..., None]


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
        Param(
            "kaleido",
            0.0,
            1.0,
            0.0,
            "The share of the kaleidoscope in the picture, mixed in linear light: the frame cut into equal wedges "
            "about a centre point, one wedge kept and shown again, mirrored, in every other. At 0 there is none. "
            "At 1 the picture is the kaleidoscope alone.",
            strength=True,
        ),
        Param(
            "segments",
            4.0,
            16.0,
            8.0,
            "How many wedges the kaleidoscope has, read as the nearest even whole number. Each wedge line is a "
            "mirror, so a straight edge across the kept wedge becomes a polygon of that many sides: 8 makes an "
            "octagon. The picture is the same turned by 720 / segments degrees. It changes nothing while kaleido "
            "is 0.",
        ),
        Param(
            "angle",
            -180.0,
            180.0,
            -90.0,
            "Where the kept wedge points from the centre, in degrees clockwise on the screen from the right: -90 "
            "is straight up, 90 straight down. It changes nothing while kaleido is 0.",
        ),
        Param(
            "spin",
            -30.0,
            30.0,
            0.0,
            "How fast the kaleidoscope's pattern turns about the centre, in degrees a second: clockwise on the "
            "screen above 0. It reads the same wedge of the picture as it turns. It changes nothing while kaleido "
            "is 0.",
            steady=True,
        ),
        Param(
            "kx",
            0.0,
            1.0,
            0.5,
            "Where the kaleidoscope's centre is, as a part of the width from the left. It changes nothing while "
            "kaleido is 0.",
        ),
        Param(
            "ky",
            0.0,
            1.0,
            0.5,
            "Where the kaleidoscope's centre is, as a part of the height from the top. It changes nothing while "
            "kaleido is 0.",
        ),
        Param(
            "core",
            0.0,
            1.0,
            0.0,
            "How far from the centre the kaleidoscope fades out to the scene, as a part of the fitted height: "
            "none at the centre, whole from this distance. At 0 it is whole everywhere. It changes nothing while "
            "kaleido is 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount, kaleido = values["amount"], values["kaleido"]
        if amount == 0.0 and kaleido == 0.0:
            return frame
        height, width = frame.shape[:2]
        unit = span(height, width)
        linear = srgb_to_linear(frame)
        out = linear
        if amount != 0.0:
            line = (width - 1) / 2.0 + values["centre"] * width
            out = fold(linear, line, values["side"] < 0.5, amount, values["reach"], unit, axis=1)
            if values["four"] > 0.0:
                out = fold(out, (height - 1) / 2.0, True, amount * values["four"], values["reach"], unit, axis=0)
        if kaleido != 0.0:
            count = wedges(values["segments"])
            # A still picture is the pattern at 0 seconds.
            seconds = 0.0 if self.context.fps is None else info.seconds
            turn = turned(values["spin"], seconds, count)
            drawn = kaleidoscope(out, count, values["angle"], turn, values["kx"], values["ky"])
            weight = kaleido * core_weight(out, values["core"], values["kx"], values["ky"], unit)
            out = out * (1.0 - weight) + drawn * weight
        # A pixel no fold reached keeps the input's own numbers: a round trip through linear light would not
        # give them back exactly.
        changed = np.any(out != linear, axis=-1)
        result = frame.copy()
        result[changed] = np.clip(linear_to_srgb(out[changed]), 0.0, 1.0)
        return result
