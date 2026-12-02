"""Visual acuity suppression: the whole picture loses sharpness, as through an out-of-focus lens.

Built to https://effectindex.com/effects/visual-acuity-suppression. The entry says the blur may cover the whole
view or only parts of it. Only the whole view is built. Blurring parts of the view is not built yet. The
entry's companion effects (double vision, visual agnosia) are not built yet either.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register

# The Gaussian is cut off this many standard deviations from its centre. What lies beyond holds under a
# thousandth of its weight; the kept weights are scaled to sum to 1.
REACH = 4.0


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


@register
class VisualAcuitySuppression(Effect):
    name = "visual-acuity-suppression"
    title = "Blur"
    summary = "The whole picture is blurred, as when looking through an out-of-focus lens."
    params = (
        Param(
            "blur",
            0.0,
            0.05,
            0.0,
            "The standard deviation of the Gaussian blur, as a fraction of the picture's height. Raising it "
            "spreads each point of the picture over a wider spot and takes more detail from it.",
            strength=True,
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        blur = values["blur"]
        if blur == 0.0:
            return frame
        sigma = blur * frame.shape[0]  # in pixels; a fraction of the height looks the same at any size
        weights = gaussian_kernel(sigma)
        # A lens mixes light, so the mixing is done in linear light.
        linear = blur_axis(blur_axis(srgb_to_linear(frame), weights, 0), weights, 1)
        return np.clip(linear_to_srgb(linear), 0.0, 1.0)
