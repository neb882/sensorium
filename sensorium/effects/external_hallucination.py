"""External hallucination, its lowest level only: soft dark shapes that come in bursts and drift across the picture.

Built to https://effectindex.com/effects/external-hallucination. The entry describes things that are not there
seen in the real surroundings, in levels that run from fleeting shapes at the edge of what can be made out up to
figures that look real. Only the first level is built: shapes with no form, here soft dark smudges. Nothing with a
face or a figure, and nothing that can be recognised as a thing, is drawn, now or later, without the owner's word.
The look is built to two makers of the reference videos, who show soft black blobs that bloom in bursts and drift
across the room (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B, video 12, effect 12.3: 5 to
8 blobs a burst, 0.04 to 0.14 of the height across, gone in 2 to 3 seconds, and the likeness to videos 4 and 5 the
reply finds after it; and the list of techniques two or more makers share, item 7, dark deliriant rooms with
drifting smoke). PsychonautWiki gives the deliriants' hallucinations of things that are not there
(`docs/SUBSTANCES.md`).

How it works. Bursts come one every `every` seconds. Burst `n` lasts `life` seconds and its middle is at
`n * every` seconds, so a still picture, which is at 0 seconds, is the middle of the first burst. Each burst has a
centre anywhere in the frame and `count` blobs, which start up to `spread` from that centre (a start past the
frame's edge is mirrored back inside) and drift, each its own way, at `drift`. A blob comes in over the first fifth of its life and goes over the last two fifths, on a smooth
ramp whose steepest part is 1.11 times that of a straight line, so that at the defaults and 24 frames a second its
middle never darkens by more than a tenth of `darkness` from one frame to the next. A blob is soft over the outer
half of its radius, and its outline is bent by a smooth surface of the lattice (`sensorium/lattice.py`) that moves
with it, so that it reads as a smudge of smoke and not as a disc. Where blobs overlap their shares are joined as
chances are (one less the product of what each leaves), so that no pixel loses more than `darkness` of its light.
The light is multiplied in linear light, so colour is kept and only brightness falls.

`feather` (FX-27) softens the rim into a smoky halo. The second model saw the blobs as dark grey splats with clear
rims, where video 12's have black cores in wide smoky halos
(`docs/exchange/034-the-tuned-drafts-with-the-new-code.reply.md`, section 2, difference 1). At 0 a blob is drawn as
before: whole within half of its bent radius and gone at the bent radius. At 1 it is whole within the same core and
falls smoothly to nothing at 1.6 times the bent radius, so the bend of the outline is kept in the halo's shape; in
between, the outer end lies that share of the way. The 1.6 is guessed.

Everything is a function of the frame's seconds, the effect's seed and the burst's number: nothing is remembered
from frame to frame, so a seek and a render agree. Places and sizes are parts of the frame's fitted height (`span`
in `sensorium/effects/nystagmus.py`), so two sizes of frame show the same blobs.

Not built yet: shapes that are lighter than the scene, shapes in a colour, shapes that keep to the edge of the eye
or to dark corners, shapes that take a form, and every higher level of the entry.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.colour_shifting import surface
from sensorium.effects.nystagmus import span
from sensorium.lattice import grain_hash

# The two streams of the lattice: the numbers that place and size the blobs, and the surface that bends outlines.
BLOB_STREAM, OUTLINE_STREAM = 7, 8
# The first whole number of the hash for a burst's centre; the blobs use 0 to 7, their places in the burst.
CENTRE_SLOT = 8
# The parts of a blob's life: it comes in over the first fifth and goes over the last two fifths.
COME_IN, GO_FROM = 0.2, 0.6
# The ramp of a fade: its slope rises over the first tenth and falls over the last tenth, so its steepest part is
# 1 / (1 - EASE) times a straight line's.
EASE = 0.1
# A blob's size is 0.6 to 1.4 times `size`.
SIZE_LOW, SIZE_SPAN = 0.6, 0.8
# The outline: the surface is read round a circle of this many lattice steps' radius, one point for each direction
# out from the blob's centre, and moves the edge in or out by up to BEND of the radius in that direction (the
# surface runs from -0.5 to 0.5). The bend so depends on the direction alone, and the outline is a smooth wavy loop.
OUTLINE_SCALE = 1.3
BEND = 0.35
# The bent radius at which a blob is gone, at `feather` 1, as a part of the bent radius (it is 1 at `feather` 0).
FEATHER_REACH = 0.6
# Each blob reads its own part of the lattice: this many steps along u and along v for each blob of a burst.
OFFSET_U, OFFSET_V = 17.0, 31.0


def ease(s: float) -> float:
    """A smooth ramp from 0 at `s` 0 to 1 at `s` 1, flat at both ends. Its slope rises evenly over the first
    EASE of the way, holds at 1 / (1 - EASE) and falls evenly over the last EASE."""
    s = min(max(s, 0.0), 1.0)
    peak = 1.0 / (1.0 - EASE)
    if s < EASE:
        return peak * s * s / (2.0 * EASE)
    if s > 1.0 - EASE:
        return 1.0 - peak * (1.0 - s) * (1.0 - s) / (2.0 * EASE)
    return peak * (s - EASE / 2.0)


def envelope(part: float) -> float:
    """How strong a blob is at a part of its life, 0 to 1: rising over the first fifth, whole until three fifths,
    falling over the last two fifths."""
    if part <= 0.0 or part >= 1.0:
        return 0.0
    if part < COME_IN:
        return ease(part / COME_IN)
    if part > GO_FROM:
        return ease((1.0 - part) / (1.0 - GO_FROM))
    return 1.0


def blob_count(count: float) -> int:
    """The nearest whole number of blobs (a half rounds up)."""
    return int(math.floor(count + 0.5))


def bursts(seconds: float, every: float, life: float) -> range:
    """The numbers of the bursts that are alive at `seconds`: burst `n` runs from `n * every - life / 2` for
    `life` seconds."""
    return range(math.floor((seconds - life / 2.0) / every) + 1, math.floor((seconds + life / 2.0) / every) + 1)


def number(seed: int, n: int, who: int, which: int) -> float:
    """A number from 0 up to 1 for burst `n`: the hash of (`who`, `which`, `n`) in the blobs' stream. `who` is a
    blob's place in the burst, or CENTRE_SLOT for the burst's centre, and `which` says which of its numbers."""
    return float(grain_hash(who, which, n, seed, BLOB_STREAM)) / 2.0**32


def inside(value: float, half: float) -> float:
    """A place along one side, mirrored back at the frame's edges (at `-half` and `half`) and then held inside."""
    if value > half:
        value = 2.0 * half - value
    elif value < -half:
        value = -2.0 * half - value
    return min(max(value, -half), half)


def blobs(seed: int, seconds: float, values: dict[str, float], width: int, height: int) -> list[dict]:
    """The blobs alive at `seconds`, each with its centre (`x`, `y`) and `radius` in parts of the fitted height
    from the frame's centre (x to the right, y down), its strength `cover` (0 to 1), its burst `n` and its place
    `j` in the burst. Blobs that are not alive, or have no strength, are left out."""
    every, life = values["every"], values["life"]
    unit = span(height, width)
    wide, tall = width / unit, height / unit  # the frame's sides in parts of the fitted height
    found = []
    for n in bursts(seconds, every, life):
        age = seconds - (n * every - life / 2.0)
        cover = envelope(age / life)
        if cover <= 0.0:
            continue
        cx = (number(seed, n, CENTRE_SLOT, 0) - 0.5) * wide
        cy = (number(seed, n, CENTRE_SLOT, 1) - 0.5) * tall
        for j in range(blob_count(values["count"])):
            angle = 2.0 * math.pi * number(seed, n, j, 0)
            reach = values["spread"] * math.sqrt(number(seed, n, j, 1))
            radius = 0.5 * values["size"] * (SIZE_LOW + SIZE_SPAN * number(seed, n, j, 2))
            heading = 2.0 * math.pi * number(seed, n, j, 3)
            travel = values["drift"] * age
            # A blob starts inside the frame: a start past an edge is mirrored back in.
            start_x = inside(cx + reach * math.cos(angle), wide / 2.0)
            start_y = inside(cy + reach * math.sin(angle), tall / 2.0)
            found.append({
                "x": start_x + travel * math.cos(heading),
                "y": start_y + travel * math.sin(heading),
                "radius": radius,
                "cover": cover,
                "n": n,
                "j": j,
            })
    return found


def shape(
    dx: np.ndarray, dy: np.ndarray, radius: float, seed: int, n: int, j: int, feather: float = 0.0
) -> np.ndarray:
    """How much of a blob each point holds, 0 to 1, from its offset from the blob's centre (parts of the fitted
    height): whole within half of the bent radius, falling smoothly to nothing at the bent radius times
    1 + FEATHER_REACH * `feather`. The bent radius in a direction is the radius moved by the outline surface read at
    that direction on a circle."""
    distance = np.hypot(dx, dy)
    with np.errstate(divide="ignore", invalid="ignore"):
        across, down = np.where(distance > 0.0, dx / distance, 0.0), np.where(distance > 0.0, dy / distance, 0.0)
    bend = surface(across * OUTLINE_SCALE + OFFSET_U * j, down * OUTLINE_SCALE + OFFSET_V * j, n, seed,
                   OUTLINE_STREAM)
    edge = radius * (1.0 + 2.0 * BEND * bend)
    if feather == 0.0:
        s = np.clip((edge - distance) / (0.5 * edge), 0.0, 1.0)
    else:
        out = 1.0 + FEATHER_REACH * feather
        s = np.clip((out * edge - distance) / ((out - 0.5) * edge), 0.0, 1.0)
    return s * s * (3.0 - 2.0 * s)


def keeps(seed: int, seconds: float, values: dict[str, float], width: int, height: int) -> np.ndarray:
    """What part of the darkening each pixel escapes, height by width: 1 where no blob is, down to 0 in the middle
    of a blob at the height of its life. A pixel's darkening is `darkness` times one less this."""
    unit = span(height, width)
    feather = values["feather"]
    keep = np.ones((height, width))
    for blob in blobs(seed, seconds, values, width, height):
        # The farthest a bent outline, or its halo, reaches, in pixels.
        reach = blob["radius"] * (1.0 + BEND) * (1.0 + FEATHER_REACH * feather) * unit
        px = blob["x"] * unit + (width - 1) / 2.0
        py = blob["y"] * unit + (height - 1) / 2.0
        x0, x1 = max(int(math.floor(px - reach)), 0), min(int(math.ceil(px + reach)) + 1, width)
        y0, y1 = max(int(math.floor(py - reach)), 0), min(int(math.ceil(py + reach)) + 1, height)
        if x0 >= x1 or y0 >= y1:
            continue
        dx = (np.arange(x0, x1, dtype=np.float64)[None, :] - px) / unit
        dy = (np.arange(y0, y1, dtype=np.float64)[:, None] - py) / unit
        held = shape(dx, dy, blob["radius"], seed, blob["n"], blob["j"], feather)
        keep[y0:y1, x0:x1] *= 1.0 - blob["cover"] * held
    return keep


@register
class ExternalHallucination(Effect):
    name = "external-hallucination"
    title = "Dark shapes that drift"
    summary = "Soft dark smudges bloom in bursts, drift across the picture, each its own way, and fade."
    params = (
        Param(
            "darkness",
            0.0,
            0.85,
            0.0,
            "How much of the light the middle of a blob takes away at the height of its life, in linear light. "
            "Colour is kept and only brightness falls. At 0 nothing is drawn.",
            strength=True,
        ),
        Param(
            "count",
            1.0,
            8.0,
            5.0,
            "How many blobs a burst has (the nearest whole number). It changes nothing while darkness is 0.",
        ),
        Param(
            "size",
            0.03,
            0.2,
            0.08,
            "How wide a blob is, as a part of the frame's fitted height (the height of the largest 16 by 9 frame "
            "that fits inside it). Each blob is 0.6 to 1.4 times this. It changes nothing while darkness is 0.",
        ),
        Param(
            "every",
            2.0,
            30.0,
            8.0,
            "The seconds from one burst to the next. It changes nothing while darkness is 0.",
            steady=True,
        ),
        Param(
            "life",
            1.0,
            6.0,
            2.5,
            "How many seconds a burst lasts. A blob comes in over the first fifth of this and goes over the last "
            "two fifths. It changes nothing while darkness is 0.",
            steady=True,
        ),
        Param(
            "drift",
            0.0,
            0.3,
            0.06,
            "How fast a blob moves, each its own way, as a part of the fitted height a second. At 0 the blobs "
            "stand still. It changes nothing while darkness is 0.",
        ),
        Param(
            "spread",
            0.1,
            1.0,
            0.6,
            "How far from a burst's centre its blobs start, as a part of the fitted height. A burst's centre is "
            "anywhere in the frame, a new place each burst. It changes nothing while darkness is 0.",
        ),
        Param(
            "feather",
            0.0,
            1.0,
            0.0,
            "How smoky a blob's rim is. At 0 a blob is whole within half of its radius and gone at its radius. At "
            "1 it is whole within the same core and fades smoothly to nothing at 1.6 times its radius, a soft halo "
            "that keeps the blob's bent outline. It changes nothing while darkness is 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        darkness = values["darkness"]
        if darkness == 0.0:
            return frame
        height, width = frame.shape[:2]
        keep = keeps(self.seed, info.seconds, values, width, height)
        # A pixel no blob reaches keeps the input's own numbers: a round trip through linear light would not give
        # them back exactly.
        touched = keep < 1.0
        if not touched.any():
            return frame
        out = frame.copy()
        linear = srgb_to_linear(frame[touched]) * (1.0 - darkness * (1.0 - keep[touched]))[:, None]
        out[touched] = np.clip(linear_to_srgb(linear), 0.0, 1.0)
        return out
