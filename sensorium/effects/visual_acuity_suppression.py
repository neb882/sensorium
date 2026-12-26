"""Visual acuity suppression: the picture loses sharpness, as through an out-of-focus lens, evenly or stretched
along one direction, over the whole frame or a part of it.

Built to https://effectindex.com/effects/visual-acuity-suppression. The entry says the blur may cover the whole
view or only parts of it. The entry's companion effects (double vision, visual agnosia) are not built yet.

`across` and `angle` stretch the blur along one direction. They are built to the first reference video's
deliriant state, as the second model measured it from the file (docs/exchange/026-a-first-deliriant-draft.reply.md,
sections 1 and 4): in its bursts the picture smears straight up and down while thin sideways detail stays sharp,
and the ratio of vertical to horizontal sharpness falls from 1.13 to 0.47. Standing: seen in that video only.

`place` keeps the blur to a part of the frame. It is built to the entry's "only parts of it", with the frame's
middle and its outer part as the only places: it uses the weight from the centre to the edges of `stepped-copies`.
Standing: described (the entry). The outer part blurred while the middle stays sharper was seen in the same video's
sink.

How it works, in linear light. The standard deviation along `angle` is a part of the picture's shorter side, set by
`blur`, and across it `across` times that. (Until FX-110 it was a part of the height, so that an upright picture was
blurred more against its width than the same picture held wide.) A round blur over the whole frame
(`across` 1, `place` 0) is two passes of one Gaussian, down
and then across, as it was before the blur could be stretched or placed. A blur at an angle of exactly 0, 90 or
180 degrees is the same two passes, each with its own standard deviation. At any other angle it is two line passes
(`blur_line`): the picture moved along the angle by each whole number of pixels within the Gaussian's reach, each
move read as the mix of the four pixels around the moved point and weighted, then the same across. The line passes
are about six times slower than the passes down and across (2.0 to 2.5 seconds against 0.3 to 0.4 for a frame of
960 by 540 at `blur` 0.02 and `across` 0.2, on a shared cloud machine). With `place` other than 0 the blurred picture is
mixed with the input by the place weight, and where the weight is 0 the input's own numbers come back.

How `blur` is read (FX-38). The standard deviation grows faster as `blur` rises: it is `spread(blur)` of the
shorter side, 0 at 0, 0.05 at 0.05, and in between `0.05 * (exp(3.5 * blur / 0.05) - 1) / (exp(3.5) - 1)`. Before, it was
`blur` itself, and a quarter of the range already made 69 percent of the mean change to the photograph that the top
makes (`docs/EFFECTS.md`, "Faults seen by a second model", fault 6). With the bend, a quarter, a half and three
quarters of the range make 25, 59 and 78 percent of it on the photograph (`web/photo.png`). The bend 3.5 was fitted to
that photograph alone, and is guessed for any other picture.

Not built yet: a blur that changes direction across the frame (along rays from the middle, say), a part of the
frame other than the middle or the outer part, and the disc shape of a real out-of-focus lens (the blur is a
Gaussian). Nobody has rated it.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.stepped_copies import place_weight
from sensorium.effects.visual_haze import even_steps

# The Gaussian is cut off this many standard deviations from its centre. What lies beyond holds under a
# thousandth of its weight; the kept weights are scaled to sum to 1.
REACH = 4.0
# How much the blur's size bends up as `blur` rises (`even_steps` in visual_haze.py). Fitted on the photograph, FX-38.
BLUR_BEND = 3.5


def spread(blur: float) -> float:
    """The standard deviation, as a part of the shorter side, that the parameter `blur` asks for."""
    return even_steps(blur, 0.05, BLUR_BEND)


def gaussian_kernel(sigma: float) -> np.ndarray:
    """Weights for offsets 0 to ceil(REACH * sigma), of a Gaussian that sums to 1 when mirrored about 0."""
    radius = max(1, math.ceil(REACH * sigma))
    offsets = np.arange(radius + 1, dtype=np.float64)
    weights = np.exp(-0.5 * (offsets / sigma) ** 2)
    return weights / (weights[0] + 2.0 * weights[1:].sum())


def blur_axis(linear: np.ndarray, weights: np.ndarray, axis: int) -> np.ndarray:
    """One one-dimensional pass over a height by width by 3 picture. The border pixels are repeated outward,
    so the edges do not darken."""
    radius = len(weights) - 1
    pad = [(0, 0), (0, 0), (0, 0)]
    pad[axis] = (radius, radius)
    padded = np.pad(linear, pad, mode="edge")
    height, width, _ = linear.shape
    # Laid out flat, a shift by one pixel is a contiguous slice: by whole rows down, by 3 values along.
    step = (width * 3, 3)[axis]
    flat = padded.reshape(-1) if axis == 0 else padded.reshape(height, -1)
    span = linear.size if axis == 0 else width * 3

    def window(start: int) -> np.ndarray:
        if axis == 0:
            return flat[start * step : start * step + span]
        return flat[:, start * step : start * step + span]

    out = weights[0] * window(radius)
    both = np.empty_like(out)
    # The kernel is symmetric: the two pixels at each offset share one weight. Adding in a fixed order, with
    # no library routine, keeps the pixels the same on every machine.
    for offset in range(1, radius + 1):
        np.add(window(radius - offset), window(radius + offset), out=both)
        both *= weights[offset]
        out += both
    return out.reshape(linear.shape)


def blur_line(linear: np.ndarray, weights: np.ndarray, angle: float) -> np.ndarray:
    """One one-dimensional pass along `angle` (degrees, x to the right and y down) over a height by width by 3
    picture: the sum over `k` from `-r` to `r` of `weights[|k|]` times the picture moved by `k` pixels along
    (cos, sin) of the angle, where `r` is the kernel's reach.

    A move by a part of a pixel is the mix of the four pixels around the moved point, by how close each is, as
    `sensorium.warp.sample` reads. The move is the same for every pixel, so each read is four shifted slices of a
    padded picture. The border pixels are repeated outward. The pad is `r + 1` pixels: the cosine of 90 degrees is
    not exactly 0, so a move straight down also moves sideways by a sliver, and its neighbour lies one pixel
    further out.
    """
    radius = len(weights) - 1
    pad = radius + 1
    padded = np.pad(linear, [(pad, pad), (pad, pad), (0, 0)], mode="edge")
    height, width, _ = linear.shape
    radians = math.radians(angle)
    cos, sin = math.cos(radians), math.sin(radians)

    def moved(k: int) -> np.ndarray:
        # The picture read at each pixel plus k pixels along the angle: the four pixels around that point, mixed.
        dx, dy = k * cos, k * sin
        x0, y0 = math.floor(dx), math.floor(dy)
        fx, fy = dx - x0, dy - y0
        top, left = pad + y0, pad + x0
        upper = padded[top : top + height, left : left + width] * (1.0 - fx)
        upper += padded[top : top + height, left + 1 : left + 1 + width] * fx
        lower = padded[top + 1 : top + 1 + height, left : left + width] * (1.0 - fx)
        lower += padded[top + 1 : top + 1 + height, left + 1 : left + 1 + width] * fx
        upper *= 1.0 - fy
        lower *= fy
        upper += lower
        return upper

    out = weights[0] * moved(0)
    # The two moves at each distance share one weight. Adding in a fixed order, with no library routine, keeps
    # the pixels the same on every machine.
    for offset in range(1, radius + 1):
        both = moved(-offset)
        both += moved(offset)
        both *= weights[offset]
        out += both
    return out


def stretched(linear: np.ndarray, sigma: float, across: float, angle: float) -> np.ndarray:
    """The picture blurred with the standard deviation `sigma` (pixels) along `angle` and `across * sigma`
    across it, in the light handed in."""
    along = gaussian_kernel(sigma)
    # A standard deviation of 0 is no blur, and the kernel would divide by it: the pass across is skipped.
    sideways = gaussian_kernel(across * sigma) if across > 0.0 else None
    if across == 1.0 or angle in (0.0, 90.0, 180.0):
        # The blur's axes lie on the picture's own: a pass down (axis 0), then one across (axis 1).
        down, right = (along, sideways) if across == 1.0 or angle == 90.0 else (sideways, along)
        out = linear if down is None else blur_axis(linear, down, 0)
        return out if right is None else blur_axis(out, right, 1)
    out = blur_line(linear, along, angle)
    return out if sideways is None else blur_line(out, sideways, angle + 90.0)


@register
class VisualAcuitySuppression(Effect):
    name = "visual-acuity-suppression"
    title = "Blur"
    summary = (
        "The picture is blurred, as when looking through an out-of-focus lens, evenly or stretched along one "
        "direction, over the whole frame or only part of it."
    )
    params = (
        Param(
            "blur",
            0.0,
            0.05,
            0.0,
            "How much the picture is blurred. At 0.05 the standard deviation of the Gaussian blur along its long "
            "axis is 0.05 of the picture's shorter side, so that a picture held upright is blurred as much as the same "
            "picture held wide. Below it the blur's size grows slowly at first and faster near the top, so that equal "
            "steps make near-equal changes to a photograph. Raising it spreads each point "
            "of the picture over a wider spot and takes more detail from it.",
            strength=True,
        ),
        Param(
            "across",
            0.0,
            1.0,
            1.0,
            "The blur across the angle as a part of the blur along it. At 1 the blur is round. Lowering it keeps "
            "the detail that runs along the angle sharper, until at 0 each point is smeared into a line.",
        ),
        Param(
            "angle",
            0.0,
            180.0,
            90.0,
            "The direction the blur smears the picture in, in degrees, with 0 sideways and 90 straight up and "
            "down. 0 and 180 are the same direction. It changes nothing while the blur is round.",
        ),
        Param(
            "place",
            -1.0,
            1.0,
            0.0,
            "Where in the frame the blur shows. 0 is everywhere, 1 is the middle only and -1 is the outer part "
            "only.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        if values["blur"] == 0.0:
            return frame
        blur = spread(values["blur"])
        height, width = frame.shape[:2]
        sigma = blur * min(height, width)  # in pixels; a part of the shorter side looks the same at any size
        across, angle, place = values["across"], values["angle"], values["place"]
        if across == 1.0 and place == 0.0:
            # The round blur over the whole frame, as it was before it could be stretched or placed.
            weights = gaussian_kernel(sigma)
            # A lens mixes light, so the mixing is done in linear light.
            linear = blur_axis(blur_axis(srgb_to_linear(frame), weights, 0), weights, 1)
            return np.clip(linear_to_srgb(linear), 0.0, 1.0)
        linear = srgb_to_linear(frame)
        blurred = stretched(linear, sigma, across, angle)
        if place == 0.0:
            return np.clip(linear_to_srgb(blurred), 0.0, 1.0)
        weight = place_weight(height, width, place)[..., None]
        out = np.clip(linear_to_srgb(linear + weight * (blurred - linear)), 0.0, 1.0)
        # Where the blur does not show, the input's own numbers come back, not their round trip through linear light.
        return np.where(weight > 0.0, out, frame)
