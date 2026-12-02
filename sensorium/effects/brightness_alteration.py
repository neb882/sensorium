"""Brightness alteration: the view looks dimmer and darker than it is, or now and then brighter.

Built to https://effectindex.com/effects/brightness-alteration. The entry says vision usually becomes dimmer or
darker, and can also become lighter and more vivid, depending on the person's surroundings and what they have
taken. Both directions are built: `stops` below 0 dims and above 0 brightens. The entry says nothing of how
fast the change comes and goes. That it swells and falls over a few seconds is taken from the first reference
video's measurement (docs/REFERENCES.md), and the range of `period` is a guess.

Photosensitivity. `flicker` stays False, and may. The shortest `period` is 2 seconds, and the change rises from
nothing to its whole size and falls back once in a period, so a pixel can rise and fall at most once in 2
seconds. That is half a flash a second, against a limit of three a second (WCAG 2.x, 2.3.1).
tests/test_brightness_alteration.py counts the flashes at the top of every range.

Not built yet: a change of contrast, a tint, and bursts that come at uneven times. Here the swell is one smooth
wave of one length, the same over the whole picture. The entry also names pupil dilation and photophobia as
companions: neither is built.

How it works. In linear light every pixel is multiplied by 2 ** (stops * level), then held to 0 to 1. `level` is
how much of the change is on at this moment: 1 - swell + swell * wave, where wave is 0 at 0 seconds, 1 half a
period later and 0 again at one period. With `swell` 0 the change is steady. The channels are multiplied by the
same number, so the ratio between them is kept wherever none reached 1.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register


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
            "Anything that would pass white stays at white.",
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
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        stops = values["stops"]
        if stops == 0.0:
            return frame
        now = level(values["swell"], values["period"], info.seconds)
        linear = srgb_to_linear(frame) * 2.0 ** (stops * now)
        # Held to white after going back to sRGB: white in linear light is white in sRGB, so this is the same as
        # holding the light to 1.
        return np.clip(linear_to_srgb(linear), 0.0, 1.0)
