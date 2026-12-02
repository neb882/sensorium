"""Environmental patterning: fine ridges form on the surfaces of the scene and stay on them.

Built to https://effectindex.com/effects/environmental-patterning, which describes the textures of things
shifting into patterns made of the same material. The second model found it in two videos by one maker as fine
wavy ridges, like a fingerprint or the grain of wood, locked onto stone and bark, cut cleanly by the dark gaps
between stones, with faint pastel colour along the bright ridges, and ranked patterning that stays on its surface
the second largest gap of the psychedelic drafts
(`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A, the second gap, and Part B, video 8).

How it works. The ridges are the level lines of the picture's own lightness, smoothed. Lightness here is the
cube root of luminance, so that ridges are spaced evenly to the eye. Smoothed over `radius`, it is a soft
landscape of the scene: a lit mound is a hill, a shadow a hollow. A ridge runs wherever that landscape passes one
of `bands` evenly spaced heights, as contour lines run on a map, so the ridges ring each mound and follow each
edge. Because they are drawn from the frame itself they move with the things in it, with no tracking.

`detail` adds the difference between that landscape and a four times broader one, which makes small bumps count
for more and fills broad surfaces with rings. Along a ridge the picture is made lighter and between ridges darker,
by `depth` at most. Dark parts keep no ridges (below a lightness of 0.25 none, above 0.5 all), and neither do
parts where the landscape is flat, whose level lines would be broad smears. `tint` gives the light side of each
ridge a pastel colour that runs round the loop of hues from ridge to ridge and carries no luminance. `speed` makes
the ridges creep up the landscape, that many ridges a second. A still picture is the frame at 0 seconds.

Not built yet: patterns of other kinds (cells, scales, weaves), and ridges that keep their place on a surface
when the light on it changes.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.colour_shifting import ACROSS_1, ACROSS_2
from sensorium.effects.nystagmus import span
from sensorium.effects.visual_acuity_suppression import gaussian_kernel

# The second landscape is this many times broader than the first.
BROADER = 4.0
# How much the difference of the two landscapes counts at `detail` 1, beside the landscape itself.
DETAIL_GAIN = 3.0
# Ridges fade in between these lightnesses (cube roots of luminance): the dark gaps between things stay dark.
DARK_FROM, DARK_FULL = 0.25, 0.5
# Ridges are whole where the landscape rises by this much lightness over the frame's fitted height, and fade to
# none where it is flat.
SLOPE_FULL = 3.0


def blur_plane(plane: np.ndarray, sigma: float) -> np.ndarray:
    """A height by width array blurred by a Gaussian of `sigma` pixels, down and then across. The border is
    repeated outward. The sums are made in a fixed order, so every machine gives the same numbers."""
    weights = gaussian_kernel(sigma)
    radius = len(weights) - 1
    out = plane
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[axis] = (radius, radius)
        padded = np.pad(out, pad, mode="edge")
        length = out.shape[axis]

        def window(start: int) -> np.ndarray:
            return padded[start : start + length] if axis == 0 else padded[:, start : start + length]

        total = weights[0] * window(radius)
        for offset in range(1, radius + 1):
            total += weights[offset] * (window(radius - offset) + window(radius + offset))
        out = total
    return out


def smooth_step(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def ridges(lightness: np.ndarray, sigma: float, reach: float, bands: float, detail: float, shift: float):
    """The ridge wave (-1 between ridges to 1 on one), where ridges may be (0 to 1) and the phase, for a
    lightness plane. `sigma` is in pixels and `reach` is the frame's fitted height in pixels."""
    near = blur_plane(lightness, sigma)
    phase = bands * near + shift
    if detail > 0.0:
        phase = phase + detail * DETAIL_GAIN * bands * (near - blur_plane(near, sigma * np.sqrt(BROADER**2 - 1.0)))
    down, along = np.gradient(near)
    slope = np.hypot(down, along) * reach
    allowed = smooth_step((lightness - DARK_FROM) / (DARK_FULL - DARK_FROM)) * np.clip(slope / SLOPE_FULL, 0.0, 1.0)
    return np.cos(2.0 * np.pi * phase), allowed, phase


@register
class EnvironmentalPatterning(Effect):
    name = "environmental-patterning"
    title = "Patterns on surfaces"
    summary = "Fine ridges, like a fingerprint or the grain of wood, form on the surfaces of the scene and stay on them."
    params = (
        Param(
            "depth",
            0.0,
            0.6,
            0.0,
            "How much lighter the picture is along a ridge and darker between ridges, as a part of its own "
            "light. At 0 there are no ridges. Raising it makes the ridges plainer.",
            strength=True,
        ),
        Param(
            "bands",
            4.0,
            24.0,
            10.0,
            "How many ridges there are between black and white. Raising it gives more, finer ridges on every "
            "surface. It changes nothing while depth is 0.",
        ),
        Param(
            "radius",
            0.005,
            0.04,
            0.02,
            "How far the picture is smoothed before the ridges are drawn, as a part of the frame's fitted height "
            "(the height of the largest 16 by 9 frame that fits inside it). Raising it gives broader, rounder "
            "rings that follow the large shapes; lowering it gives ridges that follow small detail. It changes "
            "nothing while depth is 0.",
        ),
        Param(
            "detail",
            0.0,
            1.0,
            0.5,
            "How much small bumps count beside large ones. At 0 the ridges only follow the broad light and "
            "shade; raising it fills broad surfaces with rings. It changes nothing while depth is 0.",
        ),
        Param(
            "speed",
            0.0,
            1.0,
            0.15,
            "How fast the ridges creep, in ridges a second: at 1 each ridge reaches its neighbour's place in a "
            "second. At 0 they stand still on their surfaces. It changes nothing while depth is 0.",
            steady=True,
        ),
        Param(
            "tint",
            0.0,
            1.0,
            0.3,
            "How much pastel colour the light side of each ridge takes, a different hue from ridge to ridge. "
            "At 0 the ridges are only lighter and darker. It changes nothing while depth is 0.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        depth = values["depth"]
        if depth == 0.0:
            return frame
        height, width = frame.shape[:2]
        reach = span(height, width)
        seconds = 0.0 if self.context.fps is None else info.seconds
        linear = srgb_to_linear(frame)
        luminance = linear @ LUMINANCE
        wave, allowed, phase = ridges(
            np.cbrt(luminance), values["radius"] * reach, reach, values["bands"], values["detail"],
            values["speed"] * seconds,
        )
        strength = depth * allowed
        out = linear * (1.0 + strength * wave)[..., None]
        tint = values["tint"]
        if tint > 0.0:
            hue = np.pi * phase
            size = (tint * strength * np.maximum(wave, 0.0) * luminance)[..., None]
            out = out + size * (np.cos(hue)[..., None] * ACROSS_1 + np.sin(hue)[..., None] * ACROSS_2)
        return np.clip(linear_to_srgb(np.clip(out, 0.0, 1.0)), 0.0, 1.0)
