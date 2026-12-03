"""Stepped copies: the picture is followed by a few see-through copies of itself, stepped one behind another along
a line.

The Effect Index has no entry for copies of a still thing laid out in steps. Its `double-vision` is two views as
from crossed eyes, and its `tracers` and `after-images` follow movement and time. So the effect takes a plain name.
It is built to docs/REFERENCES.md, "What a second model saw and heard in video 1": in the first reference video's
ketamine state there is no steady doubled picture but short bursts in which part of the picture is followed by
three to five see-through copies of itself, 30 to 50 percent solid, reaching 0.04 to 0.16 of the frame's height,
one burst running up and down in the middle of the frame and two running slantwise over the outer parts. The copies
did not follow anything that moved. Standing: described by a second model, with the sizes by eye. Any strength given
to this effect is a guess that nobody has rated.

How it works, in linear light. Copy `k` of `n` is the picture shifted along `angle` by `k / n * reach` of the height,
with the frame's edge as `double-vision` has it: a copy whose read lies beyond the frame drops out there, its share
scaled by `inside` (`sensorium/warp.py`), and the light it would have carried stays with the picture itself (FX-38,
fault 4; until then the read was mirrored at the edge, which drew a folded strip 0.10 to 0.20 of the height wide along
the border the copies step away from). The copies' weights fall by the factor
`1 - fade` from one copy to the next and are scaled to add up to `solidity`. Where in the frame the copies show is
set by `place`: the weight of the copies at a pixel is a smooth function of how near the pixel is to the centre.

With `rays` above 0 the line the copies step along is not the same everywhere: it turns toward the line from the
frame's centre through each pixel, so the copies step straight away from the centre (`directions`). The first
reference's psilocybin state has its outer part made of such rays (docs/REFERENCES.md, "What a second model saw in
the other states of video 1"; described by a second model, sizes by eye).

`clear` keeps a middle part of the frame free of copies, on top of `place`: the share of the copies is also
multiplied by a weight that is 0 inside `clear` of the fitted height (`span`, as `nystagmus` has it) from the centre
and comes in by a smooth step over the next quarter of it (`clear_weight`, in `chromatic_aberration.py`). Three makers
of the reference videos keep the middle crisp (docs/exchange/032-how-the-new-references-were-made.reply.md; described
by a second model, sizes by eye).

What it leaves out. A burst that comes and goes is not built in: a profile's wave on `reach`, cut off at the
bottom of the parameter's range, makes the copies swell out and clear back (docs/PROFILES.md, "Waves"). The
bursts' places in the frame are a weight from the centre to the edges, not a shape that can be drawn anywhere.
Nothing makes the steps unequal, and nothing tints them.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.chromatic_aberration import clear_weight
from sensorium.effects.nystagmus import span
from sensorium.warp import FEATHER, grid, inside, sample


def place_weight(height: int, width: int, place: float) -> np.ndarray:
    """How much of the copies each pixel gets, height by width, 0 to 1.

    `m` is 1 at the frame's centre and 0 on every edge, and `u` its smooth step. For `place` from 0 to 1 the weight
    is `1 - place * (1 - u)`: 1 at the centre, falling to `1 - place` at the edges. For `place` from -1 to 0 it is
    `1 + place * u`: 1 at the edges, falling to `1 + place` at the centre. At `place` 0 it is 1 everywhere.
    An axis one pixel long counts as the centre along that axis.
    """
    x, y = grid(height, width)
    mx = 1.0 - np.abs(2.0 * x / (width - 1) - 1.0) if width > 1 else np.ones_like(x)
    my = 1.0 - np.abs(2.0 * y / (height - 1) - 1.0) if height > 1 else np.ones_like(y)
    m = np.minimum(mx, my)
    u = m * m * (3.0 - 2.0 * m)
    return 1.0 - place * (1.0 - u) if place >= 0.0 else 1.0 + place * u


def directions(height: int, width: int, angle: float, rays: float) -> tuple[np.ndarray, np.ndarray]:
    """The way the copies step off at each pixel, as the two parts of a unit vector, each height by width.

    `angle` is in degrees, as the parameter is, with y running down. `a` is (cos, sin) of the angle, the same
    everywhere. `o` is the unit vector from the frame's centre, `((width - 1) / 2, (height - 1) / 2)`, to the
    pixel, turned by `angle`; at the centre itself, where there is no such direction, it is `a`. The result is
    `(1 - rays) * a + rays * o` made a unit vector, and `a` where that is shorter than 1e-9. At `rays` 0 it is
    `a` everywhere, and at 1 it points straight away from the centre, turned by `angle`.
    """
    radians = math.radians(angle)
    cos, sin = math.cos(radians), math.sin(radians)
    x, y = grid(height, width)
    ex, ey = x - (width - 1) / 2.0, y - (height - 1) / 2.0
    distance = np.hypot(ex, ey)
    centre = distance < 1e-9
    safe = np.where(centre, 1.0, distance)
    ex, ey = ex / safe, ey / safe
    ox = np.where(centre, cos, ex * cos - ey * sin)
    oy = np.where(centre, sin, ex * sin + ey * cos)
    vx, vy = (1.0 - rays) * cos + rays * ox, (1.0 - rays) * sin + rays * oy
    length = np.hypot(vx, vy)
    short = length < 1e-9
    length = np.where(short, 1.0, length)
    return np.where(short, cos, vx / length), np.where(short, sin, vy / length)


def copy_count(copies: float) -> int:
    """The nearest whole number of copies (a half rounds up)."""
    return int(math.floor(copies + 0.5))


@register
class SteppedCopies(Effect):
    name = "stepped-copies"
    title = "Stepped copies"
    index_entry = False
    built_to = (
        "docs/REFERENCES.md, 'What a second model saw and heard in video 1': the ketamine state's bursts of "
        "stepped see-through copies (described by a second model, sizes by eye)"
    )
    summary = "The picture is followed by a few see-through copies of itself, stepped one behind another along a line."
    params = (
        Param(
            "reach",
            0.0,
            0.2,
            0.0,
            "How far the last copy lies from the picture, as a fraction of the picture's height. Raising it "
            "spreads the copies further along the line.",
            strength=True,
        ),
        Param(
            "copies",
            1.0,
            8.0,
            4.0,
            "How many copies follow the picture, read as the nearest whole number. Raising it fills the line "
            "between the picture and the last copy with more, closer steps.",
        ),
        Param(
            "angle",
            -180.0,
            180.0,
            0.0,
            "The way the copies step off, in degrees. 0 is to the right and 90 is straight down, as in "
            "double-vision.",
        ),
        Param(
            "solidity",
            0.0,
            0.8,
            0.4,
            "The share of the light the copies carry together. The picture itself keeps the rest. Raising it "
            "makes the copies more solid and the picture fainter.",
        ),
        Param(
            "fade",
            0.0,
            1.0,
            0.5,
            "How much fainter each copy is than the one before it. At 0 all copies are equal. At 1 only the "
            "first is seen.",
        ),
        Param(
            "place",
            -1.0,
            1.0,
            0.0,
            "Where in the frame the copies show. 0 is everywhere, 1 is the middle only and -1 is the outer part "
            "only.",
        ),
        Param(
            "rays",
            0.0,
            1.0,
            0.0,
            "How far the copies step along rays from the middle of the frame in place of one line. At 0 every "
            "copy steps along the angle. At 1 every copy steps straight away from the middle of the frame, and "
            "the angle is added to that direction as a turn.",
        ),
        Param(
            "clear",
            0.0,
            0.6,
            0.0,
            "The radius of a middle part of the frame that keeps no copies, as a fraction of the picture's fitted "
            "height (the height of the largest 16 by 9 frame inside it). It works on top of `place`. Inside it the "
            "picture is the input, exactly. The copies come in smoothly over the next quarter of the fitted height "
            "and are whole beyond that. At 0 there is no clear middle.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        reach, solidity = values["reach"], values["solidity"]
        if reach == 0.0 or solidity == 0.0:
            return frame
        height, width = frame.shape[:2]
        n = copy_count(values["copies"])
        rays = values["rays"]
        # Copy k has the weight (1 - fade) ** (k - 1), then all are scaled to add up to one. At a fade of 1 the
        # first copy takes it all, since 0 ** 0 is 1.
        weights = [(1.0 - values["fade"]) ** k for k in range(n)]
        total = sum(weights)
        weights = [w / total for w in weights]
        place = values["place"]
        # The share of light the copies carry at each pixel, solidity times the place weight.
        clear = values["clear"]
        share = solidity if place == 0.0 else solidity * place_weight(height, width, place)[..., None]
        if clear > 0.0:
            # The clear middle takes the copies out of the centre of the frame, on top of `place`.
            share = share * clear_weight(height, width, clear)[..., None]
        x, y = grid(height, width)
        if rays == 0.0:
            angle = math.radians(values["angle"])
            cos, sin = math.cos(angle), math.sin(angle)
        else:
            vx, vy = directions(height, width, values["angle"], rays)
        linear = srgb_to_linear(frame)
        copies = np.zeros_like(linear)
        lost = np.zeros(linear.shape[:2])  # the part of the copies' weight whose reads lie beyond the frame
        feather = max(FEATHER * span(height, width), 1.0)
        for k in range(1, n + 1):
            # Copy k is the picture moved by d along the angle, so each of its pixels reads the picture at the
            # point d back from it. Where that point lies beyond the frame the copy drops out, softly over the
            # feather, and the picture keeps the light it would have carried.
            d = k / n * reach * height
            if rays == 0.0:
                px, py = x - d * cos, y - d * sin
            else:
                # Along rays the direction is that of each pixel's own ray from the frame's centre.
                px, py = x - d * vx, y - d * vy
            counts = inside(px, py, height, width, feather)
            copies += (weights[k - 1] * counts)[..., None] * sample(linear, px, py, edge="mirror")
            lost += weights[k - 1] * (1.0 - counts)
        # What the copies lost stays with the picture. Where every read lies inside the frame `lost` is 0 and the
        # sum is the one it was before FX-38, to the last bit.
        out = np.clip(linear_to_srgb((1.0 - share) * linear + share * (copies + lost[..., None] * linear)), 0.0, 1.0)
        if place != 0.0 or clear > 0.0:
            # Where no copy shows, the input's own numbers come back, not their round trip through linear light.
            out = np.where(share > 0.0, out, frame)
        return out
