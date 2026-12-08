"""How dark a frame is, and the gain that lets an effect see a dark frame as a lit one (FX-70).

Two effects cut what they draw by the picture's lightness: `environmental-patterning` draws no ridges where the
lightness (the cube root of luminance) is under 0.25, and `texture-liquidation` counts a sector as flat under a
spread of a level. A dark scene (a room in the evening, the `night` scene of `tools/scenes.py`) then gets almost no
ridges and a plain blur. Each takes a parameter `adapt`, 0 to 1, which works out the frame's mean lightness and a gain
from it, as an eye adapts to the dark. The web page has the same in `web/lib/adapt.js`, worked out on the graphics card.

The gain is `1 + adapt * (clamp(KEY / max(mean, KEY / MAX_GAIN), 1, MAX_GAIN) - 1)`. It is never under 1, so a lit
frame is never made to look darker to an effect; a frame whose mean is KEY or more gets exactly 1. A black frame gets
MAX_GAIN and stays black. The frame is read alone: nothing is kept from one frame to the next. KEY and MAX_GAIN are
guessed (FX-70): KEY is under the mean lightness of both lit scenes of `tools/scenes.py` (moss 0.4047, forest 0.486).
"""

from __future__ import annotations

import numpy as np

from sensorium.colour import LUMINANCE

# The mean lightness at and above which a frame counts as lit, and gets a gain of 1. Guessed.
KEY = 0.40
# The largest gain, which a black frame gets. Guessed.
MAX_GAIN = 4.0


def mean_lightness(linear: np.ndarray) -> float:
    """The mean over every pixel of the cube root of its luminance, for a picture in linear light."""
    return float(np.cbrt(linear @ LUMINANCE).mean())


def gain(mean: float, adapt: float) -> float:
    """The gain for a frame of this mean lightness at this `adapt`: 1 at `adapt` 0, never under 1."""
    full = min(max(KEY / max(mean, KEY / MAX_GAIN), 1.0), MAX_GAIN)
    return 1.0 + adapt * (full - 1.0)
