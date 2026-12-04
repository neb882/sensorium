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

`tint` gives colour to what has little of its own. The second model found, in two makers' videos, washes of
pink, violet and amber over grey stones and a sandy path while the sky and green leaves kept their colour
(the same reply, Part B, videos 8 and 10). A turn of hue cannot do that: a grey has no hue to turn. So patches of
the frame, half of `size` across, are each given a hue of their own from the loop, and a pixel inside a patch is
moved toward that hue by `tint`, less the more colour it has already. Its luminance is kept as before. The tint
keeps off the highlights (FX-24): its weight is whole up to an encoded luminance of 0.6 (the pixel's luminance in
linear light, encoded as sRGB) and falls by a smooth step to nothing at 0.85, so mid-tones take the washes and pale
sky and white take none. The second model saw the washes on mid-tone stone and earth in video 8, with the sky
keeping its own colour (`docs/exchange/033-the-new-drafts-beside-the-references.reply.md`, section 1); the two ends
are guessed.

`march` turns every hue round the loop together, steadily, that many degrees a second, on top of the turn that
`amount` gives. The same reply measured a steady turn of about 9.2 degrees a second in video 14. A still picture is
the frame at 0 seconds, so `march` does not change it. It keeps every pixel's light, as the other turn does.

`spare` (FX-27) keeps the turn off the highlights. The second model saw `march` turn a pale blue sky pink within
seconds, where video 8 keeps its sky (`docs/exchange/034-the-tuned-drafts-with-the-new-code.reply.md`, section 1,
difference 1). At `spare` 1 the turn from `amount` and from `march` falls away on the highlights, with the tint's
smooth step but its own ends: whole up to an encoded luminance of 0.5 and none from 0.8, so that a pale blue sky,
near 0.75 to 0.8, keeps its colour and a deeper blue, near 0.6, keeps most of it (the orchestrator's choice of
2026-12-03; the ends are guessed). At a share between 0 and 1 it falls away by that share.

Not built yet: a shift that follows the things in the picture (it follows smooth regions of the screen), and a
choice of which hues take part.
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
# Surfaces from the lattice: the turn of hue, where the tinted patches are (it and the stream two on from it), and
# the hue of each patch.
STREAM, PATCH_STREAM, HUE_STREAM = 0, 1, 2
# A patch is where its surface is above PATCH_FROM, and is whole from PATCH_FULL up: about half of the frame.
# TINT_GAIN is how far a grey is moved from its grey at `tint` 1, as a part of its luminance.
PATCH_FROM, PATCH_FULL = -0.15, 0.25
TINT_GAIN = 1.5
# The tint is whole up to this encoded luminance and gone from the second up, with a smooth step between.
TINT_HIGH_FROM, TINT_HIGH_NONE = 0.6, 0.85
# The turn of `spare` 1 is whole up to this encoded luminance and gone from the second up, with the same step.
SPARE_FROM, SPARE_NONE = 0.5, 0.8
# The hue where the hue surface is 0, as an angle from ACROSS_1: a pink. The references' washes are pink, violet
# and amber more often than green.
HUE_FIRST = 4.45
# Two directions across the axis, at right angles: a hue is an angle between them. Neither carries luminance.
ACROSS_1 = np.cross(AXIS, [1.0, 0.0, 0.0]) / np.linalg.norm(np.cross(AXIS, [1.0, 0.0, 0.0]))
ACROSS_2 = np.cross(AXIS, ACROSS_1)


def highlights(grey: np.ndarray, start: float = TINT_HIGH_FROM, end: float = TINT_HIGH_NONE) -> np.ndarray:
    """1 up to an encoded luminance of `start`, 0 from `end`, and a smooth step between, from each pixel's
    luminance in linear light. The tint's ends are the defaults."""
    high = np.clip((linear_to_srgb(grey) - start) / (end - start), 0.0, 1.0)
    return 1.0 - high * high * (3.0 - 2.0 * high)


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
        Param(
            "tint",
            0.0,
            1.0,
            0.0,
            "How strongly patches of the picture that have little colour (greys, stone, sand, pale walls) are "
            "washed with a hue of their own, each patch a different one. At 0 nothing is washed. Strong colours, "
            "black and white are hardly touched. The patches are half of size across and move with speed.",
            strength=True,
        ),
        Param(
            "march",
            0.0,
            30.0,
            0.0,
            "How many degrees a second every hue turns round the loop, all together and always the same way, on "
            "top of amount's turn. At 0 nothing marches. A still picture is not changed by it. Greys, black and "
            "white never move.",
            strength=True,
            steady=True,
        ),
        Param(
            "spare",
            0.0,
            1.0,
            0.0,
            "How much the highlights are spared the turn of hue from amount and march. At 1 the turn is whole up "
            "to an encoded luminance of 0.5 and gone from 0.8, with a smooth step between, so a pale sky keeps its "
            "colour. "
            "At 0 every pixel turns alike. It changes nothing while amount and march are 0.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def turns(
        self, height: int, width: int, size: float, speed: float, seconds: float, stream: int = STREAM,
        turned: float = 0.0,
    ) -> np.ndarray:
        """One of the surfaces at every pixel, from about -1 to 1. The first is the part of `amount` each pixel is
        turned by. `turned` turns the lattice about the frame's centre, in radians."""
        cell = size * span(height, width)
        x = (np.arange(width) + 0.5 - width / 2.0)[None, :] / cell
        y = (np.arange(height) + 0.5 - height / 2.0)[:, None] / cell
        if turned == 0.0:
            u, v = x, y
        else:
            u, v = x * np.cos(turned) - y * np.sin(turned), x * np.sin(turned) + y * np.cos(turned)
        step = seconds * speed
        n = int(np.floor(step))
        f = step - n
        mix = f * f * (3.0 - 2.0 * f)
        s = surface(u, v, n, self.seed, stream)
        if mix > 0.0:
            s = (1.0 - mix) * s + mix * surface(u, v, n + 1, self.seed, stream)
        return SURFACE_GAIN * s

    def patches(self, height: int, width: int, size: float, speed: float, seconds: float) -> np.ndarray:
        """Where the tint goes, 0 to 1. Two surfaces on lattices turned different ways, the second at half the
        size, are added, so that a patch's edge does not run along the lattice's lines."""
        wide = self.turns(height, width, 0.5 * size, speed, seconds, PATCH_STREAM, turned=0.6)
        fine = self.turns(height, width, 0.25 * size, speed, seconds, PATCH_STREAM + 2, turned=-0.45)
        patch = np.clip((0.7 * wide + 0.5 * fine - PATCH_FROM) / (PATCH_FULL - PATCH_FROM), 0.0, 1.0)
        return patch * patch * (3.0 - 2.0 * patch)

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount, tint = values["amount"], values["tint"]
        seconds = 0.0 if self.context.fps is None else info.seconds
        # The march's turn, in radians, less its whole turns (the same in the page).
        march = np.deg2rad((values["march"] * seconds) % 360.0)
        # In a rise or a fall the march's rate is held (it is steady), and its turn is weighted by its share
        # (`EffectUse.values`): at 1, the march's whole turn; at 0, none, so that a fall comes down to the input.
        share = values.get("march_share", 1.0)
        if share == 0.0:
            march = 0.0
        if amount == 0.0 and tint == 0.0 and march == 0.0:
            return frame
        height, width = frame.shape[:2]
        size, speed = values["size"], values["speed"]
        angle = (2.0 * np.pi * amount * self.turns(height, width, size, speed, seconds))[..., None]
        if march != 0.0 and share == 1.0:
            angle = angle + march
        linear = srgb_to_linear(frame)
        grey = (linear @ LUMINANCE)[..., None]
        spared = 1.0
        if values["spare"] > 0.0:
            # The turn falls away on the highlights, by the share `spare`.
            spared = 1.0 - values["spare"] * (1.0 - highlights(grey, SPARE_FROM, SPARE_NONE))
            angle = angle * spared
        away = linear - grey
        # The part along the axis stays, and the part across it is turned (Rodrigues' formula).
        along = (away @ AXIS)[..., None] * AXIS
        across = away - along
        turned = along + np.cos(angle) * across + np.sin(angle) * np.cross(AXIS, across)
        if march != 0.0 and share < 1.0:
            # A part of the march's turn: the colour across the axis mixed, by the share, with itself turned by the
            # march. The mix runs along a straight line, so it never turns past the march.
            march = march * spared
            across = turned - along
            turned = along + (1.0 - share + share * np.cos(march)) * across + share * np.sin(march) * np.cross(AXIS, across)
        if tint > 0.0:
            patch = self.patches(height, width, size, speed, seconds)
            # Half a turn each way at the surface's ends: neighbouring patches differ, and no patch holds the
            # whole loop as a rainbow.
            hue = HUE_FIRST + np.pi * self.turns(height, width, size, speed, seconds, HUE_STREAM, turned=0.3)
            # How much colour a pixel has: 0 for a grey, 1 for a colour with one of its three parts at nothing.
            top = linear.max(axis=-1)
            coloured = np.where(top > 0.0, (top - linear.min(axis=-1)) / np.maximum(top, 1e-12), 0.0)
            # Off the highlights: whole up to an encoded luminance of TINT_HIGH_FROM, none from TINT_HIGH_NONE.
            weight = (TINT_GAIN * tint * patch * (1.0 - coloured))[..., None] * grey * highlights(grey)
            turned = turned + weight * (np.cos(hue)[..., None] * ACROSS_1 + np.sin(hue)[..., None] * ACROSS_2)
        # Turning round the luminance direction keeps `turned @ AXIS`, and so the luminance, to rounding. What is
        # left of the difference is taken out exactly, so that no light moves at all.
        turned = turned - ((turned @ LUMINANCE)[..., None]) * (1.0 / LUMINANCE.sum())
        # A colour past what the screen shows comes back toward its grey along a straight line.
        with np.errstate(divide="ignore", invalid="ignore"):
            reach = np.where(turned > 0, (1.0 - grey) / turned, np.where(turned < 0, grey / -turned, np.inf))
        keep = np.clip(reach.min(axis=-1, keepdims=True), 0.0, 1.0)
        return np.clip(linear_to_srgb(grey + keep * turned), 0.0, 1.0)
