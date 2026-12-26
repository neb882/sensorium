"""Brightness alteration: the view looks dimmer and darker than it is, or now and then brighter.

Built to https://effectindex.com/effects/brightness-alteration. The entry says vision usually becomes dimmer or
darker, and can also become lighter and more vivid, depending on the person's surroundings and what they have
taken. Both directions are built: `stops` below 0 dims and above 0 brightens. The entry says nothing of how
fast the change comes and goes. That it swells and falls over a few seconds is taken from the first reference
video's measurement (docs/REFERENCES.md), and the range of `period` is a guess.

Photosensitivity. `flicker` stays False, and may. The shortest `period` is 2 seconds, and the change rises from
nothing to its whole size and falls back once in a period, so a pixel can rise and fall at most once in 2
seconds. That is half a flash a second, against WCAG 2.x's three a second (2.3.1). Its flash test went with HK-03,
when the owner lifted the cap on flashing (2026-12-04).

Not built yet: a change of contrast, and bursts that come at uneven times. Here the swell is one smooth wave of one
length, the same over the whole picture. The entry also names pupil dilation and photophobia as
companions: neither is built.

How it works. In linear light every pixel is multiplied by the gain 2 ** (stops * level). `level` is how much of
the change is on at this moment: 1 - swell + swell * wave, where wave is 0 at 0 seconds, 1 half a period later and
0 again at one period. With `swell` 0 the change is steady.

The highlights roll off (FX-38). Until then a brightened channel that passed 1 was cut off at 1, so at +2 stops the
sunlit parts went to flat white with yellow-green edges where one channel was cut and the others were not
(`docs/EFFECTS.md`, "Faults seen by a second model", fault 7). Now, when the gain is above 1, a pixel whose
brightest channel `m` (after the gain) is above a knee `k = 1 / sqrt(gain)` is scaled down by `shoulder(m) / m`,
where `shoulder(m) = k + (1 - k) * tanh((m - k) / (1 - k))`. Below the knee the light is the gain times the input,
as before. Above it the brightest channel climbs smoothly toward 1 and never reaches it, and all three channels are
scaled by one number, so a pixel keeps the ratio between its channels everywhere. The knee is 1 at a gain of 1 and
falls as the gain rises: 0.71 at +1 stop and 0.5 at +2. White in the input comes out within 0.000002 of white at any
gain above 1. Dimming (a gain below 1) cannot pass white and is the plain multiplication. Standing of the knee's
rule: guessed. Nobody has rated it.

The colour of the light (DR-08, 2026-12-04). `warmth` lights the picture warmer (above 0) or cooler (below 0), as the
light of a low sun or of shade does. In linear light each channel takes a gain of its own: red 1 + 0.25 w and blue
1 - 0.35 w, where w is `warmth` times `level`, and green the gain that keeps the luminance of a grey as it was. At a
warmth of 1 that is red 1.25, green 0.961 and blue 0.65. It swells with `stops`, as one change of the light. The
roll-off above acts whenever any channel's gain, `stops` included, is above 1, with the knee taken from the largest,
so a white lit warm keeps the ratio between its channels and stays under 1. At a warmth of 0 the gains are exactly 1
and nothing differs from before. Built because the psilocybin draft lost its warm cast when FX-38b kept colours
within what the screen can show, and the draft's source for this effect calls it a warm bright lift. The sizes of
the two gains are guessed. Nobody has rated them.

The bright places spared (FX-108). A lift that helps a dark room also lifts a sky that is bright already, and its
clouds run together near the top of the scale. `spare` takes the lift off by the pixel's own light `t`, the largest of
its three channels in linear light before the effect, held to 1. Where the stops give a gain `G` above 1, the gain at the
pixel is `(1 - spare) * G + spare * G / (1 + (G - 1) * t)`: all of `G` where it is dark, and at `spare` 1 no gain at all at
full light. `t` times that gain never falls as `t` grows, at any `G`, so nothing changes places. `warmth` and the
roll-off come after it as before, and the roll-off still takes its knee from `G` (and the warmth), so the spared
highlights keep their distance from one another; white itself then comes out a little under white: at 0.45 stops, 0.995
of its light at `spare` 0.6 and 0.966 at 1. Dimming is not spared. At `spare` 0 nothing differs from before. Standing:
guessed. Nobody has rated it.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


def shoulder(linear: np.ndarray, gain) -> np.ndarray:
    """Light multiplied by `gain` (one number, or three, one a channel) and, where a gain is above 1, rolled off
    above the knee of the largest gain so that no channel passes 1 and each pixel keeps the ratio between its
    channels."""
    gains = np.asarray(gain, dtype=np.float64)
    out = linear * gains
    most = float(gains.max())
    if most <= 1.0:
        return out
    knee = 1.0 / np.sqrt(most)
    top = out.max(axis=-1, keepdims=True)
    over = top > knee
    with np.errstate(divide="ignore", invalid="ignore"):
        rolled = knee + (1.0 - knee) * np.tanh((top - knee) / (1.0 - knee))
        scale = np.where(over, rolled / top, 1.0)
    return out * scale


def spared(linear: np.ndarray, gain: float, spare: float) -> np.ndarray:
    """What part of `gain`, above 1, each pixel keeps, one number for its three channels: 1 in the dark, falling
    to `1 - spare + spare / gain` at full light by the largest of the pixel's channels."""
    light = np.clip(linear.max(axis=-1, keepdims=True), 0.0, 1.0)
    return (1.0 - spare) + spare / (1.0 + (gain - 1.0) * light)


# How far red and blue move at a warmth of 1 (DR-08). Guessed.
WARM_RED = 0.25
WARM_BLUE = -0.35


def tint(warmth: float) -> np.ndarray:
    """The gain of each channel for a warmth: red and blue as `WARM_RED` and `WARM_BLUE` say, green the gain that
    keeps a grey's luminance. Exactly 1, 1 and 1 at a warmth of 0."""
    if warmth == 0.0:
        return np.ones(3)
    red = 1.0 + WARM_RED * warmth
    blue = 1.0 + WARM_BLUE * warmth
    green = (1.0 - LUMINANCE[0] * red - LUMINANCE[2] * blue) / LUMINANCE[1]
    return np.array([red, green, blue])


def level(swell: float, period: float, seconds: float) -> float:
    """How much of the change is on at this moment, from 0 (none) to 1 (all of it)."""
    wave = 0.5 - 0.5 * np.cos(2.0 * np.pi * seconds / period)
    return float(1.0 - swell + swell * wave)


@register
class BrightnessAlteration(Effect):
    name = "brightness-alteration"
    title = "Brightness"
    summary = "The whole picture is made dimmer or brighter, steadily or in slow swells."
    params = (
        Param(
            "stops",
            -3.0,
            2.0,
            0.0,
            "The change at its fullest, in doublings of the light: 1 doubles it, -1 halves it, in linear light. "
            "Above 0 the brightest parts roll off smoothly toward white and keep their colour.",
            strength=True,
        ),
        Param(
            "swell",
            0.0,
            1.0,
            0.0,
            "The share of the change that comes and goes. At 0 it is steady. At 1 it rises from nothing to its "
            "whole size and falls back, once every `period`.",
        ),
        Param(
            "period",
            2.0,
            30.0,
            4.0,
            "The seconds one swell takes. A still picture is at 0 seconds, where a swell has not begun.",
            steady=True,
        ),
        Param(
            "warmth",
            -1.0,
            1.0,
            0.0,
            "The colour of the light. Above 0 the picture is lit warmer, more red and yellow and less blue, and below "
            "0 cooler; a grey keeps its luminance. At 1 red takes 1.25 times the light and blue 0.65 times. It comes "
            "and goes with the swell, as `stops` does.",
            strength=True,
        ),
        Param(
            "spare",
            0.0,
            1.0,
            0.0,
            "How much the bright places are spared a brightening. At 0 bright and dark are lifted by the same number "
            "of stops. Raising it takes the lift off by how bright a place is already, so that dark places are still "
            "lifted and a pale sky keeps its clouds; at 1 full light is not lifted at all, and white comes out a "
            "little under white. It changes nothing where the stops are at or below 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        stops, warmth = values["stops"], values["warmth"]
        if stops == 0.0 and warmth == 0.0:
            return frame
        now = level(values["swell"], values["period"], info.seconds)
        gain = float(2.0 ** (stops * now))
        light = srgb_to_linear(frame)
        if values["spare"] > 0.0 and gain > 1.0:
            light = light * spared(light, gain, values["spare"])
        linear = shoulder(light, gain if warmth == 0.0 else gain * tint(warmth * now))
        return np.clip(linear_to_srgb(linear), 0.0, 1.0)
