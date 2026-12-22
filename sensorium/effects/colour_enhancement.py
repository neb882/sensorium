"""Colour enhancement: colours look brighter and more vivid.

Built to https://effectindex.com/effects/colour-enhancement. Only the vividness half is built. The entry also
says colours look brighter, and that at higher levels they can look "surreal or seemingly impossible": neither
is built yet.

How far a colour moves (FX-38). Every colour moves in a straight line away from the grey of its luminance, in linear
light. `room` is how much further it could go, as a part of its distance from grey, before a channel reached 0 or 1.
Until FX-38 the move was `room * tanh(vividness / room)`, which reaches all of the room for any colour with little
of it: at a vividness of 2 the photograph's tan leaf litter went all the way to a loud rust-orange, its blue pushed
to nothing, while its deep green moss, which has almost no room, moved by a tenth (`docs/EFFECTS.md`, "Faults seen
by a second model", fault 7). Now the room is shared: a colour may spend `vividness / (1 + vividness)` of its room,
a third at 0.5, half at 1 and two thirds at 2, so no colour is pushed to the edge of what the screen can show and
the move keeps growing over the whole range. The move is `r * tanh(vividness / r)` with `r` that share of the room.
A colour with plenty of room still moves `1 + vividness` times as far from grey.

Measured on the photograph (`web/photo.png`) at a vividness of 2, as the mean chroma in Oklab against the input's:
the tan litter 1.64 times (1.95 before), the moss 1.07 (1.10 before), and the litter's hue turned 5.1 degrees
toward red (7.6 before). The moss cannot move much further without leaving what the screen can show, at its own
lightness, so the two still move unevenly. Standing of the share: guessed. Nobody has rated it.

`spare` (FX-76) leaves faint colours nearer to what they are. A pale sky holds a trace of blue, and moved as many times
from grey as a leaf it comes out hard cyan, which reads as another colour and not as the same one stronger (the owner's
word of 2026-12-06: colours pop and do not change). A pixel's vividness is multiplied by a smooth step of its
saturation, `(max - min) / max` of its encoded channels, from 0 at SPARE_FROM to 1 at SPARE_FULL, by the share `spare`.
Both ends are guessed. At `spare` 0, the default, the arithmetic is what it was.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


# The saturation up to which `spare` 1 keeps a colour as it is, and from which it is moved in full.
SPARE_FROM = 0.2
SPARE_FULL = 0.5


@register
class ColourEnhancement(Effect):
    name = "colour-enhancement"
    title = "Vivid colour"
    summary = "Every colour moves away from the grey of the same luminance."
    params = (
        Param(
            "vividness",
            0.0,
            2.0,
            0.0,
            "A colour far from the most vivid the screen can show moves 1 + vividness times as far from grey. "
            "One nearer to it moves by less: at most vividness / (1 + vividness) of the way that is left, so "
            "none is pushed to the edge. One already there does not move.",
            strength=True,
        ),
        Param(
            "spare",
            0.0,
            1.0,
            0.0,
            "How much faint colours are left as they are. At 1 a near-grey wall or a pale sky hardly moves, and a "
            "colour of some strength of its own moves as at 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        want = values["vividness"]
        if want == 0.0:
            return frame
        linear = srgb_to_linear(frame)
        grey = (linear @ LUMINANCE)[..., None]
        away = linear - grey
        # Each channel moves in a straight line as the colour leaves grey, so how far a pixel can go before a
        # channel reaches 0 or 1 has a closed form, and it changes smoothly from one colour to the next.
        if values["spare"] > 0.0:
            high = frame.max(axis=-1, keepdims=True)
            faint = np.where(high > 0, (high - frame.min(axis=-1, keepdims=True)) / np.where(high > 0, high, 1.0), 0.0)
            t = np.clip((faint - SPARE_FROM) / (SPARE_FULL - SPARE_FROM), 0.0, 1.0)
            want = want * (1.0 - values["spare"] * (1.0 - t * t * (3.0 - 2.0 * t)))
        with np.errstate(divide="ignore", invalid="ignore"):
            reach = np.where(away > 0, (1 - grey) / away, np.where(away < 0, grey / -away, np.inf))
            room = np.clip(reach.min(axis=-1, keepdims=True) - 1, 0.0, 1e6)
            # The share of its room a colour may spend (FX-38).
            share = room * (want / (1.0 + want))
            # A soft limit: the move approaches that share and never jumps to it. A hard limit would leave a
            # visible crease where vivid areas stop moving.
            move = np.where(share > 0, share * np.tanh(want / share), 0.0)
        return np.clip(linear_to_srgb(grey + away * (1 + move)), 0.0, 1.0)
