"""Contrast: the tones of the picture are spread further apart about a middle tone, or drawn closer together.

The Effect Index has no entry about contrast (checked 2026-12-02: none of its visual entries is about it, and the
brightness alteration entry does not mention it), so the effect takes a plain name and is marked
`index_entry = False`. It is built to the first reference video's ketamine state, as the second model measured it
from the files (docs/exchange/019-ketamine-3-beside-its-reference.reply.md, section 3, item 1, and section 4,
item 1; docs/exchange/020-ketamine-4-beside-its-reference.reply.md, row 1 and section 4, item 1): there the picture
darkens while its contrast rises, the spread of luminance going up by about 36 percent while the mean falls by 22
to 25 percent. Standing: described by a second model, seen in that video only. `brightness-alteration` multiplies
the light, which lowers the spread as it darkens, so it cannot do this alone.

What it reaches. At the top of its range (`amount` 1) it raises the spread of the luminance of
docs/images/source.png by about 16 percent at `pivot` 0.5 and 19 percent at 0.45, on its own, while the mean falls
by 13 and 10 percent (measured on that photograph; docs/reports/FX-16.md has the table). The reference's figures need the darkening of `brightness-alteration` beside it, in a profile. Nobody
has rated it.

How it works. Each channel's sRGB-encoded value `v`, 0 to 1, goes through one curve (`curve` below). The curve is
taken on the encoded values and not in linear light, because contrast is judged on lightness as it is seen. It
keeps 0, 1 and `pivot` where they are, rises everywhere and has the slope `2 ** amount` at `pivot`, so at `amount` 1
the tones next to `pivot` are spread twice as far apart and at -1 half as far. Because the curve acts on each
channel, raising the contrast also makes the picture more colourful, and lowering it makes it greyer.

`flicker` stays False. The effect has no time of its own; a profile's wave on `amount` is the only way it changes,
and the render's own count of flashing holds that.

Not built yet: contrast that differs across the picture (in the shadows only, or near edges), and a curve that
follows the picture's own mean. The pivot is a fixed tone.
"""

from __future__ import annotations

import numpy as np

from sensorium.effects import Effect, FrameInfo, Param, register


def curve(v: np.ndarray, amount: float, pivot: float) -> np.ndarray:
    """The contrast curve on sRGB-encoded values `v` in 0 to 1.

    With `k = 2 ** amount - 1` and `bias(t) = t / (k * (1 - t) + 1)`, a value at or below `pivot` becomes
    `pivot * bias(v / pivot)`, and one above it `1 - (1 - pivot) * bias((1 - v) / (1 - pivot))`. The slope of
    `bias` is `(k + 1) / (k * (1 - t) + 1) ** 2`, above 0 because `k > -1`, and `2 ** amount` at `t` 1, which is
    `pivot` from either side. At `amount` 0 the values themselves are returned: the two halves give them back
    exactly only at `pivot` 0.5."""
    if amount == 0.0:
        return v
    k = 2.0 ** amount - 1.0

    def bias(t):
        return t / (k * (1.0 - t) + 1.0)

    # Each half is worked out on an argument held to 1, so that the half `np.where` throws away never divides by 0
    # nor goes past the end of the curve.
    below = pivot * bias(np.minimum(v / pivot, 1.0))
    above = 1.0 - (1.0 - pivot) * bias(np.minimum((1.0 - v) / (1.0 - pivot), 1.0))
    return np.where(v <= pivot, below, above)


@register
class Contrast(Effect):
    name = "contrast"
    title = "Contrast"
    index_entry = False
    built_to = (
        "docs/exchange/019-ketamine-3-beside-its-reference.reply.md and 020: the first reference video's ketamine "
        "state, whose contrast rises as it darkens, as a second model measured it"
    )
    summary = "The tones of the picture are spread further apart about a middle tone, or drawn closer together."
    params = (
        Param(
            "amount",
            -1.0,
            1.0,
            0.0,
            "The slope of the curve at `pivot` is 2 ** amount: at 1 the tones next to `pivot` are spread twice as far "
            "apart, at -1 half as far. Raising it darkens the shadows, lightens the highlights and makes colours "
            "more vivid; lowering it below 0 flattens the picture toward `pivot`.",
            strength=True,
        ),
        Param(
            "pivot",
            0.2,
            0.8,
            0.5,
            "The sRGB-encoded value that the curve leaves where it is. Raising it moves the tone that stays put up, "
            "so more of the picture lies below it and is darkened as the contrast rises.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        return curve(frame, amount, values["pivot"])
