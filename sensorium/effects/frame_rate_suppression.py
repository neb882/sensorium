"""Frame rate suppression: vision stutters, as in stop-motion.

Built to https://effectindex.com/effects/frame-rate-suppression (vision seems to lag and stutter, as if fewer frames
were seen each second, and can seem to freeze). The entry compares it to a strobe light; this effect changes no
brightness, it only holds frames (`docs/EFFECTS.md`, "Effects that can flash"). Standing of the ranges and
the defaults: guessed.

How it works. Each frame that is shown is held for `hold` seconds, and the frames that arrive meanwhile are dropped.
The holds are laid on the clip's own seconds, from the first frame, and not on its frames:

- The first frame starts the first hold, at its own time. A hold ends `length` seconds after it started, and the next
  hold starts there. The frame shown for a hold is the first frame at or after its start, so the frame rate moves what
  is shown by less than one frame, and at any frame rate the picture changes about 1 / `hold` times a second.
- A hold's length is `hold * (1 + uneven * (2 * r - 1))`, where r, from 0 up to 1, is the whole-number hash of
  `sensorium/lattice.py` of the hold's number (0 for the first) and the effect's own seed, over 2 ** 32. So the holds
  are up to `uneven` of `hold` longer or shorter, and the stutter does not beat evenly. A hold is never shorter than
  MIN_HOLD, so that a hold drawn near 0 cannot make the count of holds run on.
- What is shown is the very frame the effect was handed for that hold, so every output frame is an input frame.

It keeps the shown frame, the start of the hold and the hold's number as memory for one render, as `tracers` keeps its
copies. A frame whose time is before the last one's, or more than JUMP seconds after it, starts the memory again: it
is shown, and the first hold starts at its time. A still picture, which has no frame rate, comes back unchanged. While
`hold` is under MIN_HOLD every frame is shown and the memory is let go, so that the first frame after the stutter
comes back starts it afresh. The page's version has no frame rate to read either, and a redraw of the page draws the
frame on show without taking anything in (`web/effects/frame-rate-suppression.js`).

What it leaves out: the freezing the entry mentions is only a long hold, and nothing makes the picture lag behind
what it shows. Frames are dropped; none are blended.
"""

from __future__ import annotations

import numpy as np

from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.lattice import grain_hash

# The shortest hold, in seconds: shorter than a frame at a thousand frames a second.
MIN_HOLD = 1e-3

# A step of time longer than this, in seconds, starts the memory again. The longest hold is twice `hold`'s top, 1
# second, so a step past it shows the new frame whether the memory starts again or not.
JUMP = 1.0

# A frame this many seconds before the end of a hold is taken to be at it. Frame times are divisions (8 / 30 is not
# exactly 0.2666...), and without this a frame that lies on the end would be shown one frame late at some rates.
EDGE = 1e-9


def length(number: int, hold: float, uneven: float, seed: int) -> float:
    """The seconds of hold `number`: `hold`, made up to `uneven` of itself longer or shorter by the hash."""
    r = float(grain_hash(0, 0, number, seed, 0)) / 2.0**32
    return max(MIN_HOLD, hold * (1.0 + uneven * (2.0 * r - 1.0)))


@register
class FrameRateSuppression(Effect):
    name = "frame-rate-suppression"
    title = "Vision stutters"
    summary = "Each frame shown is held for a while and the frames in between are dropped, like stop-motion."
    params = (
        Param(
            "hold",
            0.0,
            0.5,
            0.0,
            "How long, in seconds, each frame that is shown is held while the frames after it are dropped. At 0 "
            "every frame is shown; at 0.25 the picture changes about four times a second.",
            strength=True,
        ),
        Param(
            "uneven",
            0.0,
            1.0,
            0.0,
            "How much each hold may be longer or shorter than `hold`, as a share of it, so that the stutter does not "
            "beat evenly. At 0 every hold is the same.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))
        self.shown: np.ndarray | None = None  # the frame on show
        self.start = 0.0  # when the hold on show started, in seconds
        self.number = 0  # which hold that is, 0 for the first
        self.last = 0.0  # the time of the last frame handed in

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        if self.context.fps is None:
            return frame
        hold, seconds = values["hold"], info.seconds
        if hold < MIN_HOLD:
            self.shown = None
            return frame
        if self.shown is None or seconds < self.last or seconds - self.last > JUMP:
            self.shown, self.start, self.number, self.last = frame.copy(), seconds, 0, seconds
            return frame
        self.last = seconds
        moved = False
        while True:
            end = self.start + length(self.number, hold, values["uneven"], self.seed)
            if end > seconds + EDGE:
                break
            self.start, self.number, moved = end, self.number + 1, True
        if moved:
            self.shown = frame.copy()
        return self.shown
