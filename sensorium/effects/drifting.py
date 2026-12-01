"""Drifting, the flowing kind: small slow eddies carry the picture along and smear it into short strokes.

Built to https://effectindex.com/effects/drifting (it names four kinds: morphing, breathing, melting and flowing;
only the flowing kind is built) and to docs/REFERENCES.md, "How the footage is moved", the lysergamide state's
first 15 seconds. Standing of the figures and the method: guessed, by eye, against that one reference. Nobody has
rated it.

How it works. The flow is the turn of the slope of a smooth random surface, so it goes round and round and
neither squeezes nor stretches the picture. The surface is made on a lattice from whole-number hashes
(`sensorium/lattice.py`), so that a shader can make the same one. Two sizes of eddy are added, the second 0.45
the size of the first and half as strong. The eddies are replaced `speed` times a second, each by a new set that
it is mixed into with a smooth weight, so nothing jumps. A pixel is carried by `amount` of the height where the
flow is strongest, and where `smear` is above 0 it is also smeared along the flow into a stroke. The flow is
strongest at the frame's edges and fades inward: `reach` says how far.

Not built yet: the Index's other three kinds (morphing, breathing, melting), strokes that follow the picture's own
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
# of the 99th percentile over 40 seeds at size 0.03 was 1.583 (spread 0.017) and over 60 seeds at size 0.1 it
# was 1.581 (spread 0.050), and the constant is 1.58. At the middle of a mix of two sets of eddies the length is
# less: 1.23 where it is 1.58 at either end, so the flow's strength breathes a little as the sets change. At
# size 0.1 a single frame's 99th percentile still ranges about 7 percent either side of 1, since a frame holds
# only about 180 cells of the larger eddy.
FLOW_SCALE = 1.58


def edge_weight(height: int, width: int, reach: float) -> np.ndarray:
    """1 at the frame's edge, falling to 0 at `reach` of the height in from the nearest edge, along s*s*(3 - 2*s).

    No pixel is further than half the height from an edge, so `reach` from 0.5 up cannot be a distance the
    weight falls over. From 0.5 up the weight is the weight at 0.5 plus the share (reach - 0.5) / 0.5 of what
    is missing from 1: at 0.5 it is 0 along the line farthest from every edge of a frame that is wider than it
    is tall, and at 1 it is 1 everywhere.
    """
    x = np.arange(width, dtype=np.float64)
    y = np.arange(height, dtype=np.float64)
    d = np.minimum(np.minimum(x, width - 1 - x)[None, :], np.minimum(y, height - 1 - y)[:, None]) / height
    s = np.clip(1.0 - d / min(reach, 0.5), 0.0, 1.0)
    weight = s * s * (3.0 - 2.0 * s)
    if reach > 0.5:
        weight = weight + (1.0 - weight) * ((reach - 0.5) / 0.5)
    return weight


@register
class Drifting(Effect):
    name = "drifting"
    summary = "Small slow eddies carry the picture along, more toward its edges, and smear it into short strokes."
    params = (
        Param(
            "amount",
            0.0,
            0.08,
            0.0,
            "How far the picture is carried where the flow is strongest, as a fraction of the picture's height. "
            "At 0 it is not carried.",
            strength=True,
        ),
        Param(
            "smear",
            0.0,
            0.08,
            0.0,
            "How long the strokes are where the flow is strongest, as a fraction of the picture's height. At 0 "
            "the picture is carried without being smeared.",
            strength=True,
        ),
        Param(
            "size",
            0.03,
            0.5,
            0.1,
            "How large the larger eddies are, as a fraction of the picture's height. Raising it makes fewer, "
            "wider eddies. It changes nothing while amount and smear are 0.",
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
            "How far in from the picture's edges the flow goes, as a fraction of the picture's height. At 1 the "
            "whole picture flows; lowering it leaves the middle still and keeps the flow at the edges.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def raw_flow(self, x, y, height, seconds, size, speed):
        """The flow before it is scaled, at the points (x, y) in pixels, `seconds` into the clip."""
        fx = np.zeros_like(x)
        fy = np.zeros_like(x)
        for j, (rel, gain) in enumerate(OCTAVES):
            cell = size * rel * height
            u, v = x / cell + 17.0 * j, y / cell + 31.0 * j
            step = seconds * speed / rel
            n = int(np.floor(step))
            f = step - n
            mix = f * f * (3.0 - 2.0 * f)
            du, dv = slope(u, v, n, self.seed, j)
            if mix > 0.0:
                du1, dv1 = slope(u, v, n + 1, self.seed, j)
                du, dv = (1.0 - mix) * du + mix * du1, (1.0 - mix) * dv + mix * dv1
            fx = fx + gain * dv
            fy = fy - gain * du
        return fx, fy

    def flow(self, x, y, height, seconds, size, speed):
        """The flow at the points (x, y) in pixels: a pair of numbers of about 1 at their largest."""
        fx, fy = self.raw_flow(x, y, height, seconds, size, speed)
        return fx / FLOW_SCALE, fy / FLOW_SCALE

    def fields(self, height, width, values, seconds):
        """Where each pixel is carried and smeared, in pixels: (dx, dy, sx, sy, weight), each an array of
        height by width. The carry is `amount * height * weight * flow` and the stroke `smear * height *
        weight * flow`, and `weight` is the edge weight."""
        x, y = grid(height, width)
        fx, fy = self.flow(x, y, height, seconds, values["size"], values["speed"])
        weight = edge_weight(height, width, values["reach"])
        carry, stroke = values["amount"] * height * weight, values["smear"] * height * weight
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
