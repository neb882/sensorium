"""Drifting: small slow eddies carry the picture along and smear it into short strokes, and `breathe` turns the
swirl into a swelling and pinching in place.

Built to https://effectindex.com/effects/drifting (it names four kinds: morphing, breathing, melting and flowing;
the flowing kind is built, and `breathe` is a first guess at the breathing kind) and to docs/REFERENCES.md, "How the footage is moved", the lysergamide state's
first 15 seconds. Standing of the figures and the method: guessed, by eye, against that one reference. Nobody has
rated it.

How it works. The flow is the turn of the slope of a smooth random surface, so it goes round and round and has no
spread: areas are kept to first order, and at a small step nothing is squeezed or stretched. A carry of several
pixels is not a small step. Measured on 640 by 360 with a carry of 0.02 of the height, the light of a one-pixel
dot after the carry ranged from 0.57 to 1.99 times its own, over 135 dots at each of four seeds. The surface is made on a lattice from whole-number hashes
(`sensorium/lattice.py`), so that a shader can make the same one. Two sizes of eddy are added, the second 0.45
the size of the first and half as strong. The eddies are replaced `speed` times a second, each by a new set that
it is mixed into with a smooth weight, so nothing jumps. A pixel is carried by `amount` of the picture's
shorter side where the flow is strongest, and where `smear` is above 0 it is also smeared along the flow into a stroke. The flow is
strongest at the frame's edges and fades inward: `reach` says how far.

Every length is a part of the picture's shorter side (FX-108): `amount`, `smear`, `size` and `reach`. In a picture no
higher than it is wide that is its height. A phone turned on its side takes the same picture with its two sides changed
about, so an upright picture is carried as many pixels as the same picture taken wide. Until then all four were parts of
the height, and an upright picture of 390 by 844 was carried 2.2 times as far.

`breathe` (FX-19) turns every flow vector by the same angle, `breathe` times 90 degrees, and keeps its length. At 0
it is the swirl above. At 1 the flow is the surface's own slope: the picture is drawn toward the surface's peaks
and away from its hollows, so it pinches at the one and swells at the other, and areas are no longer kept. At 0.5
it does both equally. It is built to replies 030 and 032 of docs/exchange/ (one reference video's lysergamide
state swirls and pinches in equal parts; its psilocybin state and a second video breathe at the edges). Standing:
guessed.

Not built yet: the Index's morphing and melting kinds, breathing that swells and shrinks whole objects, strokes that follow the picture's own
edges, and drifting that grows with the time one stares. The picture is read in linear light.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.lattice import slope
from sensorium.warp import grid, sample

# The two sizes of eddy: (their cell as a part of the larger's, their weight).
OCTAVES = ((1.0, 1.0), (0.45, 0.5))

# The raw flow's length at its 99th percentile, so that dividing by it makes that length 1. Measured on
# 2026-12-01 on frames of 1920 by 1080 at 0 seconds, where the eddies are one set and not a mix of two: the mean
# of the 99th percentile over 40 seeds at size 0.03 was 1.583 and over 60 seeds at size 0.1 it was 1.581, and the
# constant is 1.58. The spread between seeds, as measured on 30 seeds of 960 by 540 (a frame's cells, not its
# pixels, set it): at size 0.03 the standard deviation is 0.009 and the seeds run from 0.987 to 1.028 of 1; at size
# 0.1, where a frame holds only about 180 cells of the larger eddy, it is 0.034 and they run from 0.941 to 1.074.
# Over 60 seeds of 1920 by 1080 at size 0.1 the extremes were 0.926 and 1.074. While one set of eddies is mixed
# into the next the length is held by dividing each size's mix by sqrt((1 - m)**2 + m**2); the 99th percentile
# then still runs about 1 percent above its value at a whole step a quarter of the way through a mix and about 5
# percent above it at the middle (measured on 20 seeds: 1.049 at size 0.03, 1.054 at size 0.1).
FLOW_SCALE = 1.58


def edge_weight(height: int, width: int, reach: float) -> np.ndarray:
    """1 at the frame's edge, falling to 0 at `reach` of the shorter side in from the nearest edge, along
    s*s*(3 - 2*s).

    No pixel is further than half the shorter side from an edge, so `reach` from 0.5 up cannot be a distance the
    weight falls over. From 0.5 up the weight is the weight at 0.5 plus the share (reach - 0.5) / 0.5 of what
    is missing from 1: at 0.5 it is 0 along the line farthest from every edge, whichever way up the frame
    is, and at 1 it is 1 everywhere.
    """
    x = np.arange(width, dtype=np.float64)
    y = np.arange(height, dtype=np.float64)
    d = np.minimum(np.minimum(x, width - 1 - x)[None, :], np.minimum(y, height - 1 - y)[:, None])
    d = d / min(height, width)
    s = np.clip(1.0 - d / min(reach, 0.5), 0.0, 1.0)
    weight = s * s * (3.0 - 2.0 * s)
    if reach > 0.5:
        weight = weight + (1.0 - weight) * ((reach - 0.5) / 0.5)
    return weight


def turn(breathe: float) -> tuple[float, float]:
    """The cosine and sine of `breathe` times 90 degrees. They are exactly (1, 0) at 0 and (0, 1) at 1, where
    the library's cosine of a quarter turn is a little above 0."""
    if breathe == 1.0:
        return 0.0, 1.0
    angle = breathe * (np.pi / 2.0)
    return float(np.cos(angle)), float(np.sin(angle))


@register
class Drifting(Effect):
    name = "drifting"
    title = "Drifting"
    summary = "Small slow eddies carry the picture along, more toward its edges, and smear it into short strokes."
    params = (
        Param(
            "amount",
            0.0,
            0.08,
            0.0,
            "About how far the picture is carried where the flow is strongest, as a fraction of the picture's "
            "shorter side. At 0 it is not carried. The largest carry anywhere in a frame runs from about 1.2 to 1.6 "
            "times this from one seed to the next (measured on 640 by 360 at size 0.1).",
            strength=True,
        ),
        Param(
            "smear",
            0.0,
            0.08,
            0.0,
            "How long the strokes are where the flow is strongest, as a fraction of the picture's shorter side. "
            "At 0 the picture is carried without being smeared.",
            strength=True,
        ),
        Param(
            "size",
            0.03,
            0.5,
            0.1,
            "How large the larger eddies are, as a fraction of the picture's shorter side. Raising it makes "
            "fewer, wider eddies. It changes nothing while amount and smear are 0.",
        ),
        Param(
            "speed",
            0.0,
            1.0,
            0.2,
            "How many times a second the eddies are replaced by new ones. At 0 they stand still. It changes "
            "nothing while amount and smear are 0.",
            steady=True,
        ),
        Param(
            "reach",
            0.05,
            1.0,
            1.0,
            "How far in from the picture's edges the flow goes, as a fraction of the picture's shorter side. At 1 "
            "the whole picture flows; lowering it leaves the middle still and keeps the flow at the edges.",
        ),
        Param(
            "breathe",
            0.0,
            1.0,
            0.0,
            "How much of the flow swells and pinches the picture in place instead of swirling it. At 0 the "
            "picture only swirls, at 1 it only swells and pinches, and at 0.5 it does both equally. The flow is "
            "turned by this times 90 degrees and is no longer. It changes nothing while amount and smear are 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def raw_flow(self, x, y, side, seconds, size, speed):
        """The flow before it is scaled, at the points (x, y) in pixels, `seconds` into the clip. `side` is the
        picture's shorter side."""
        fx = np.zeros_like(x)
        fy = np.zeros_like(x)
        for j, (rel, gain) in enumerate(OCTAVES):
            cell = size * rel * side
            u, v = x / cell + 17.0 * j, y / cell + 31.0 * j
            step = seconds * speed / rel
            n = int(np.floor(step))
            f = step - n
            mix = f * f * (3.0 - 2.0 * f)
            du, dv = slope(u, v, n, self.seed, j)
            if mix > 0.0:
                du1, dv1 = slope(u, v, n + 1, self.seed, j)
                # Two unrelated fields mixed with the weights 1 - mix and mix are shorter than either, by
                # sqrt((1 - mix)**2 + mix**2): 0.707 at the middle. Dividing by that keeps the length where it
                # was. It is 1 at each whole step, so nothing jumps.
                keep = 1.0 / np.sqrt((1.0 - mix) ** 2 + mix**2)
                du, dv = keep * ((1.0 - mix) * du + mix * du1), keep * ((1.0 - mix) * dv + mix * dv1)
            fx = fx + gain * dv
            fy = fy - gain * du
        return fx, fy

    def flow(self, x, y, side, seconds, size, speed, breathe=0.0):
        """The flow at the points (x, y) in pixels: a pair of numbers of about 1 at their largest. `breathe`
        turns each by `breathe` times 90 degrees, from the swirl (the slope turned a quarter turn) at 0 to the
        slope itself at 1, and does not change its length."""
        fx, fy = self.raw_flow(x, y, side, seconds, size, speed)
        fx, fy = fx / FLOW_SCALE, fy / FLOW_SCALE
        if breathe == 0.0:
            return fx, fy
        cos, sin = turn(breathe)
        return cos * fx - sin * fy, sin * fx + cos * fy

    def fields(self, height, width, values, seconds):
        """Where each pixel is carried and smeared, in pixels: (dx, dy, sx, sy, weight), each an array of
        height by width. The carry is `amount * side * weight * flow` and the stroke `smear * side *
        weight * flow`, where `side` is the picture's shorter side and `weight` the edge weight."""
        side = min(height, width)
        x, y = grid(height, width)
        fx, fy = self.flow(x, y, side, seconds, values["size"], values["speed"], values["breathe"])
        weight = edge_weight(height, width, values["reach"])
        carry, stroke = values["amount"] * side * weight, values["smear"] * side * weight
        return carry * fx, carry * fy, stroke * fx, stroke * fy, weight

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        if values["amount"] == 0.0 and values["smear"] == 0.0:
            return frame
        height, width = frame.shape[:2]
        # A still picture is the frame at 0 seconds.
        seconds = 0.0 if self.context.fps is None else info.seconds
        dx, dy, sx, sy, weight = self.fields(height, width, values, seconds)
        x, y = grid(height, width)
        # Only pixels the flow reaches are read. The rest keep their own value exactly.
        moving = weight > 0.0
        x, y, dx, dy, sx, sy = (a[moving] for a in (x, y, dx, dy, sx, sy))
        linear = srgb_to_linear(frame)
        if values["smear"] == 0.0:
            mixed = sample(linear, x - dx, y - dy, edge="mirror")
        else:
            # The strokes: the mean of an odd number of reads spread evenly from one end of the stroke to the
            # other, through the point the pixel is carried from. The number is the smallest odd number that is
            # at least twice the longest stroke in pixels, so that neighbouring reads are never a pixel apart.
            longest = float(np.hypot(sx, sy).max()) if len(x) else 0.0
            reads = max(3, int(np.ceil(2.0 * longest)) | 1)
            mixed = np.zeros((len(x), 3))
            for r in range(reads):
                along = 2.0 * r / (reads - 1) - 1.0
                mixed += sample(linear, x - dx + along * sx, y - dy + along * sy, edge="mirror")
            mixed /= reads
        out = frame.copy()
        out[moving] = np.clip(linear_to_srgb(mixed), 0.0, 1.0)
        return out
