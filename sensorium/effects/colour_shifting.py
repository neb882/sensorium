"""Colour shifting: the colours of things move slowly round the loop of hues.

Built to https://effectindex.com/effects/colour-shifting, which describes the colours of objects cycling smoothly
through a loop of hues. PsychonautWiki lists it for LSD, psilocybin mushrooms and DMT (`docs/SUBSTANCES.md`). The
second model saw it in six of the reference videos, as a slow drift of hue over part of the scene while other
parts keep their colour (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A, the first gap).

How it works. Each pixel's colour is split into its luminance and what sets it apart from the grey of that
luminance. That second part is turned round the grey axis by an angle, in linear light, and put back. The
luminance of every pixel is kept, so the effect changes no block's light and cannot flash. A colour the screen
cannot show after the turn is brought toward its grey until it can, which keeps its luminance too.

The angle is `amount` turns at its largest. It differs from place to place: it follows a smooth surface through
the whole-number lattice (`sensorium/lattice.py`), whose hills are `size` of the frame's fitted height across, so
that one region goes one way round the loop while its neighbour goes the other way or stays. The surface is
replaced by a new one `speed` times a second, sliding from one to the next, so the hues wander without a jump.
A still picture is the frame at 0 seconds.

Not built yet: a shift that follows the things in the picture (it follows smooth regions of the screen), a
steady march all the way round the loop, and a choice of which hues take part.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.lattice import height as lattice_height

# The axis the colours turn round: the direction of luminance, as a unit vector. A turn round it moves no light
# between luminance and colour.
AXIS = LUMINANCE / np.linalg.norm(LUMINANCE)
# The surface's values run from -0.5 to 0.5; twice that is -1 to 1, and a hill's top reaches about 0.8 of it.
SURFACE_GAIN = 2.0
STREAM = 0


def surface(u, v, n, seed, k) -> np.ndarray:
    """The smooth surface through the lattice's heights at (u, v): the mix of the four heights round the point
    with the weight w(f) = f*f*f*(f*(f*6 - 15) + 10) along each axis, the surface whose slope is
    `sensorium.lattice.slope`."""
    u, v = np.asarray(u, dtype=np.float64), np.asarray(v, dtype=np.float64)
    iu, iv = np.floor(u).astype(np.int64) & 0xFFFFFFFF, np.floor(v).astype(np.int64) & 0xFFFFFFFF
    fu, fv = u - np.floor(u), v - np.floor(v)
    iu1, iv1 = (iu + 1) & 0xFFFFFFFF, (iv + 1) & 0xFFFFFFFF
    a, b = lattice_height(iu, iv, n, seed, k), lattice_height(iu1, iv, n, seed, k)
    c, d = lattice_height(iu, iv1, n, seed, k), lattice_height(iu1, iv1, n, seed, k)
    wu, wv = fu * fu * fu * (fu * (fu * 6.0 - 15.0) + 10.0), fv * fv * fv * (fv * (fv * 6.0 - 15.0) + 10.0)
    return (a * (1.0 - wu) + b * wu) * (1.0 - wv) + (c * (1.0 - wu) + d * wu) * wv


@register
class ColourShifting(Effect):
    name = "colour-shifting"
    title = "Shifting colour"
    summary = "The colours of regions of the picture move slowly round the loop of hues, each region its own way."
    params = (
        Param(
            "amount",
            0.0,
            1.0,
            0.0,
            "How far round the loop of hues a colour can be turned, as a part of a whole turn: at 0.5 red can "
            "reach cyan. At 0 no colour moves. Greys, black and white never move.",
            strength=True,
        ),
        Param(
            "size",
            0.1,
            3.0,
            0.6,
            "How large the regions that shift together are, as a part of the frame's fitted height (the height "
            "of the largest 16 by 9 frame that fits inside it). Raising it makes fewer, broader washes of "
            "colour. It changes nothing while amount is 0.",
        ),
        Param(
            "speed",
            0.0,
            1.0,
            0.15,
            "How many times a second the pattern of shifts is replaced by a new one, sliding from one to the "
            "next. At 0 it stands still. It changes nothing while amount is 0.",
            steady=True,
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def turns(self, height: int, width: int, size: float, speed: float, seconds: float) -> np.ndarray:
        """The surface at every pixel, from about -1 to 1: the part of `amount` each pixel is turned by."""
        cell = size * span(height, width)
        u = (np.arange(width) + 0.5 - width / 2.0)[None, :] / cell
        v = (np.arange(height) + 0.5 - height / 2.0)[:, None] / cell
        step = seconds * speed
        n = int(np.floor(step))
        f = step - n
        mix = f * f * (3.0 - 2.0 * f)
        s = surface(u, v, n, self.seed, STREAM)
        if mix > 0.0:
            s = (1.0 - mix) * s + mix * surface(u, v, n + 1, self.seed, STREAM)
        return SURFACE_GAIN * s

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        seconds = 0.0 if self.context.fps is None else info.seconds
        angle = (2.0 * np.pi * amount * self.turns(height, width, values["size"], values["speed"], seconds))[..., None]
        linear = srgb_to_linear(frame)
        grey = (linear @ LUMINANCE)[..., None]
        away = linear - grey
        # The part along the axis stays, and the part across it is turned (Rodrigues' formula).
        along = (away @ AXIS)[..., None] * AXIS
        across = away - along
        turned = along + np.cos(angle) * across + np.sin(angle) * np.cross(AXIS, across)
        # Turning round the luminance direction keeps `turned @ AXIS`, and so the luminance, to rounding. What is
        # left of the difference is taken out exactly, so that no light moves at all.
        turned = turned - ((turned @ LUMINANCE)[..., None]) * (1.0 / LUMINANCE.sum())
        # A colour past what the screen shows comes back toward its grey along a straight line.
        with np.errstate(divide="ignore", invalid="ignore"):
            reach = np.where(turned > 0, (1.0 - grey) / turned, np.where(turned < 0, grey / -turned, np.inf))
        keep = np.clip(reach.min(axis=-1, keepdims=True), 0.0, 1.0)
        return np.clip(linear_to_srgb(grey + keep * turned), 0.0, 1.0)
