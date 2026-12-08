"""Texture liquidation: fine texture smudges into soft, flat patches with clean edges, like paint.

Built to https://effectindex.com/effects/texture-liquidation. The entry says textures smudge and simplify, as in
a painting. Reply 033 (docs/exchange/033-the-new-drafts-beside-the-references.reply.md, sections 3 and 4) and
reply 032 (videos 13 and 16) saw the references smooth fine texture into soft, glossy patches with clean edges,
as an oil-paint filter does. Standing: described (the entry), seen by a second model in those videos; every
figure here is guessed, and nobody has rated it.

How it works, in linear light. It is a generalised Kuwahara filter (Papari, Petkov and Campisi, "Artistic edge
and corner enhancing smoothing", IEEE Transactions on Image Processing 16(10), 2007). The disc round each pixel,
`radius` times the fitted height across its half, is cut into eight sectors like the slices of a cake. Each
sector has a mean colour and a spread (the root of the sum of the three channels' variances). The result is the
sectors' means, each weighted by its spread to the power `-sharpness`, so a sector that holds an edge or rough
texture counts for little and a smooth one for much. Where the disc is flat all sectors are alike and the pixel
gets the mean of the disc. Beside an edge the sectors on the pixel's own side are the smooth ones, so the pixel
keeps its side and the edge stays clean while the texture inside it goes flat.

The disc is read at a fixed set of points that grows with `radius`, the same number at every size of frame, so
that the page computes the same thing in good time: four rings at 1/8, 3/8, 5/8 and 7/8 of the radius, each of
16 points at 11.25 degrees plus whole steps of 22.5 degrees, 64 points in all, and the pixel itself. A point is
read as `sensorium.warp.sample` reads with `edge="mirror"` (the mix of the four pixels round it, the picture
mirrored at the frame's edge); `read` does that read as shifted slices of a mirrored picture, because the shift is
the same for every pixel, and a test holds it to `sample`. A point counts in the two sectors whose middles lie
within 45 degrees of it, by the square of the cosine of twice the angle between them (the two shares add to 1),
and by its ring's weight, `t * exp(-2 t^2)` at `t` the ring's part of the radius (a Gaussian of half the radius,
times the ring's length). The pixel itself counts in every sector with weight `CENTRE`. A sector whose spread is
`FLAT` or less counts as flat, so a flat disc divides nothing by 0 and the weights are worked out relative to the
smoothest sector, which has weight 1.

`adapt` (FX-70) lets a dark frame be told apart as a lit one is. At `adapt` above 0 the frame's mean lightness gives a
gain (`sensorium.adapt`, never under 1, exactly 1 for a frame whose mean is 0.40 or more), and `FLAT` is divided by the
cube of the gain, since the gain is in lightness and light goes as its cube. At 0 nothing changes. Guessed.

`amount` mixes the filtered light into the input's. At `amount` 0 the input's own array comes back.

Not built yet: sectors that follow the direction of the picture's own edges (the anisotropic Kuwahara filter), the
brush strokes and glossy highlights of real paint, and the cartoon's dark outlines.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium import adapt as adaptation
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span

SECTORS = 8
RINGS = 4
ANGLES = 16
# The pixel's own weight in each sector. A sector reaching across an edge holds the pixel too, so its spread is
# large; without the pixel, a pixel beside an edge would find the far side's sectors as smooth as its own.
CENTRE = 0.25
# A sector's spread, in linear light, at or under which it counts as flat: a part of a level of 8-bit colour.
FLAT = 1.0 / 255.0


def ring_weights() -> list[tuple[float, float]]:
    """Each ring's part of the radius and its weight, from the middle out."""
    rings = []
    for j in range(RINGS):
        t = (j + 0.5) / RINGS
        rings.append((t, t * math.exp(-2.0 * t * t)))
    return rings


def points() -> list[tuple[float, float]]:
    """The 16 directions of the points, as (cos, sin) with x to the right and y down."""
    return [(math.cos(a), math.sin(a)) for a in (2.0 * math.pi * (i + 0.5) / ANGLES for i in range(ANGLES))]


# The share of a point at direction i in its first sector (i // 2) and its second (i // 2 + 1): the square of the
# cosine of twice the angle to each sector's middle, 11.25 or 33.75 degrees.
NEAR = math.cos(math.radians(22.5)) ** 2
FAR = math.cos(math.radians(67.5)) ** 2


def shares(i: int) -> tuple[tuple[int, float], tuple[int, float]]:
    """The two sectors a point at direction i counts in, each with its share."""
    first = i // 2
    return ((first, NEAR if i % 2 == 0 else FAR), ((first + 1) % SECTORS, FAR if i % 2 == 0 else NEAR))


def mirrored_pad(linear: np.ndarray, pad: int) -> np.ndarray:
    """The picture with `pad` pixels added on every side, as a mirror standing on each edge shows it (-3 reads
    3), folding as many times as it takes, as `sensorium.warp` mirrors."""
    height, width = linear.shape[:2]

    def fold(n: int, last: int) -> np.ndarray:
        v = np.arange(-pad, n + pad)
        if last == 0:
            return np.zeros_like(v)
        v = np.mod(v, 2 * last)
        return np.where(v > last, 2 * last - v, v)

    return linear[fold(height, height - 1)][:, fold(width, width - 1)]


def read(padded: np.ndarray, pad: int, height: int, width: int, dx: float, dy: float) -> np.ndarray:
    """The picture read at every pixel moved by (dx, dy): the mix of the four pixels round each moved point, by
    how close each is, as `sensorium.warp.sample` mixes them. `padded` is `mirrored_pad(picture, pad)`."""
    x0, y0 = math.floor(dx), math.floor(dy)
    fx, fy = dx - x0, dy - y0
    top, left = pad + y0, pad + x0
    a = padded[top : top + height, left : left + width]
    b = padded[top : top + height, left + 1 : left + 1 + width]
    c = padded[top + 1 : top + 1 + height, left : left + width]
    d = padded[top + 1 : top + 1 + height, left + 1 : left + 1 + width]
    upper = a * (1.0 - fx) + b * fx
    lower = c * (1.0 - fx) + d * fx
    return upper * (1.0 - fy) + lower * fy


def weights_of(spreads: np.ndarray, sharpness: float, flat: float = FLAT) -> np.ndarray:
    """Each sector's weight from its spread (sectors along the first axis): its spread, raised to at least
    `flat`, to the power `-sharpness`, divided by the smoothest sector's. The smoothest has 1, and none is above 1."""
    floored = np.maximum(spreads, flat)
    return (floored.min(axis=0) / floored) ** sharpness


def liquidated(linear: np.ndarray, radius: float, sharpness: float, flat: float = FLAT) -> np.ndarray:
    """The filtered light, from the light handed in. `radius` is in pixels; a sector whose spread is `flat` or less
    counts as flat."""
    height, width = linear.shape[:2]
    pad = math.ceil(radius) + 2
    padded = mirrored_pad(linear, pad)
    directions = points()
    total = np.full(SECTORS, CENTRE)
    # Each sector's sums of its points' weights, of their light less the pixel's own, and of the square of that,
    # summed over the channels. Light less the pixel's own keeps the numbers small, so the spread loses nothing
    # to rounding where it is small (the page works in 32-bit floats).
    sums = np.zeros((SECTORS, height, width, 3))
    squares = np.zeros((SECTORS, height, width))
    for i, (cos, sin) in enumerate(directions):
        # The rings along one direction share their sectors, so they are summed first.
        along = np.zeros((height, width, 3))
        along_squares = np.zeros((height, width))
        weight = 0.0
        for t, g in ring_weights():
            v = read(padded, pad, height, width, t * radius * cos, t * radius * sin) - linear
            along += g * v
            along_squares += g * np.einsum("ijk,ijk->ij", v, v)
            weight += g
        for sector, share in shares(i):
            total[sector] += share * weight
            sums[sector] += share * along
            squares[sector] += share * along_squares
    means = sums / total[:, None, None, None]
    spreads = np.sqrt(np.maximum(squares / total[:, None, None] - np.einsum("sijk,sijk->sij", means, means), 0.0))
    weights = weights_of(spreads, sharpness, flat)
    return linear + np.einsum("sij,sijk->ijk", weights, means) / weights.sum(axis=0)[..., None]


@register
class TextureLiquidation(Effect):
    name = "texture-liquidation"
    title = "Textures smoothed like paint"
    summary = (
        "Fine texture is smoothed into soft, flat patches like daubs of paint, while the edges between the "
        "patches stay clean."
    )
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How much of the smoothed picture is mixed into the picture, in linear light. At 1 the picture is "
            "all smoothed.",
            strength=True,
        ),
        Param(
            "radius",
            0.003,
            0.03,
            0.01,
            "The radius of the disc each pixel is smoothed over, as a part of the fitted height. Raising it "
            "makes the patches larger and takes coarser texture with them.",
        ),
        Param(
            "sharpness",
            1.0,
            16.0,
            8.0,
            "How strongly a part of the disc that holds an edge or rough texture is passed over. Raising it "
            "keeps the edges between patches harder and the patches flatter.",
        ),
        Param(
            "adapt",
            0.0,
            1.0,
            0.0,
            "How much a dark frame is seen as a lit one, as an eye adapts: the spread under which a part of the disc "
            "counts as flat is lowered by a gain from the frame's mean lightness (none for a lit frame), so the "
            "texture and edges of a dark scene are told apart as a lit scene's are. At 0 nothing changes.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        linear = srgb_to_linear(frame)
        flat = FLAT
        adapt = values.get("adapt", 0.0)
        if adapt > 0.0:
            flat = FLAT / adaptation.gain(adaptation.mean_lightness(linear), adapt) ** 3
        smooth = liquidated(linear, values["radius"] * span(height, width), values["sharpness"], flat)
        return np.clip(linear_to_srgb(linear + amount * (smooth - linear)), 0.0, 1.0)
