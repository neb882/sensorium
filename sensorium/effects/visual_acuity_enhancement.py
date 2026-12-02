"""Visual acuity enhancement: edges and fine detail look sharper, over the whole frame or a part of it.

Built to https://effectindex.com/effects/visual-acuity-enhancement. The entry says edges and details look sharper,
and at the highest level across the whole view. `amount` and `radius` are built to it. Standing: described (the
entry).

`place` keeps the sharpening to a part of the frame, with the frame's middle and its outer part as the only places:
it uses the weight from the centre to the edges of `stepped-copies`. It is built to the first reference video's
lysergamide state, as the second model measured it from the file (reply 028, section 4, item 4): the middle of the
frame stays sharp while the edges drift. Standing: seen in that video only.

How it works, in linear light and on each channel. `soft` is the picture blurred by a Gaussian whose standard
deviation is `radius` times the height, a pass down and then a pass across, with the border pixels repeated outward
(the blur of `visual-acuity-suppression`). The detail is the picture less `soft`, and `amount` times the detail is
added to the picture. The sum is cut to 0 to 1 before it is encoded, since it can fall below 0 beside a bright
edge. An edge gets a light rim on its light side and a dark rim on its dark side, each about twice `radius` times
the height wide. With `place` other than 0 the sharpened picture is mixed with the input by the place weight, and
where the weight is 0 the input's own numbers come back.

The lowest `radius` changes little on frames under about 600 rows: there the Gaussian is narrower than a third of a
pixel, and the blur barely moves a pixel, so there is little detail to add. It is kept for large frames.

Not built yet: sharpening that leaves out the picture's own noise (grain is sharpened with the rest), and any
control of the halo, the light and dark rims beside an edge. Nobody has rated it.
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.stepped_copies import place_weight
from sensorium.effects.visual_acuity_suppression import blur_axis, gaussian_kernel


@register
class VisualAcuityEnhancement(Effect):
    name = "visual-acuity-enhancement"
    title = "Sharper detail"
    summary = (
        "Edges and fine detail are made sharper, by adding to the picture more of what sets it apart from a "
        "blurred copy of itself, over the whole frame or only part of it."
    )
    params = (
        Param(
            "amount",
            0.0,
            2.0,
            0.0,
            "How much of the detail is added again. 0 is the picture unchanged. Raising it makes edges steeper "
            "and fine texture stronger, with a light rim on the light side of an edge and a dark rim on its dark "
            "side.",
            strength=True,
        ),
        Param(
            "radius",
            0.0005,
            0.01,
            0.002,
            "The size of the detail that is sharpened, as a part of the frame's height: the standard deviation of "
            "the blur the detail is measured against. Raising it sharpens coarser detail and widens the rims "
            "beside an edge.",
        ),
        Param(
            "place",
            -1.0,
            1.0,
            0.0,
            "Where in the frame the sharpening shows. 0 is everywhere, 1 is the middle only and -1 is the outer "
            "part only.",
        ),
    )

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        amount = values["amount"]
        if amount == 0.0:
            return frame
        height, width = frame.shape[:2]
        weights = gaussian_kernel(values["radius"] * height)  # in pixels; a part of the height looks the same at any size
        linear = srgb_to_linear(frame)
        soft = blur_axis(blur_axis(linear, weights, 0), weights, 1)
        # The cut comes before the encoding: beside a bright edge the sum can fall below 0.
        sharp = np.clip(linear + amount * (linear - soft), 0.0, 1.0)
        place = values["place"]
        if place == 0.0:
            return np.clip(linear_to_srgb(sharp), 0.0, 1.0)
        weight = place_weight(height, width, place)[..., None]
        out = np.clip(linear_to_srgb(linear + weight * (sharp - linear)), 0.0, 1.0)
        # Where the sharpening does not show, the input's own numbers come back, not their round trip through
        # linear light.
        return np.where(weight > 0.0, out, frame)
