"""Scenery slicing: the view is cut into clean slices that slide apart slowly and come back together.

Built to https://effectindex.com/effects/scenery-slicing (read 2026-12-03): the view seems to split into sharply cut
sections that drift slowly away from where they belong, then go and leave the scene whole again, mostly within a few
seconds. The entry names dissociatives first. Reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`,
Part A, gap 9, and video 13) saw it in one maker's ketamine state as 6 to 10 crisp level strips, each 0.08 to 0.15 of
the height tall, sliding sideways 0.03 to 0.06 of the height against their neighbours. Standing of every range and
default here: guessed (FX-32). Nobody has rated it.

How it works. The frame is cut by parallel straight lines at `angle` (0 is level) into slices, and each slice slides
along the cuts. Everything is a function of the frame's seconds and the effect's seed, never of the count of frames:

- **Cycles.** Time is cut into cycles of `cycle` seconds. Cycle n runs from `(n - 1/2) * cycle` to `(n + 1/2) *
  cycle`, so a clip opens at the height of cycle 0. Through a cycle the slide follows a raised cosine,
  `rise(u) = (1 - cos(2 * pi * u)) / 2` with u from 0 to 1 through the cycle: 0 at the cycle's start and end, 1 at its
  middle. Only where it is 0 do the cuts move to their new places and the slices take new slides, so no slice ever
  snaps. A still picture, which has no frame rate, is the frame at 0 seconds: the height of the first cycle.
- **The cuts.** Across the cuts the frame is `slices` even parts long. Cut k (k from 0 to MOST) lies k parts from the
  frame's first corner, moved by up to `uneven` of half a part by the lattice's hash (`sensorium/lattice.py`) of k,
  the cycle's number and the seed. `slices` need not be whole: the cuts past the frame's far corner are not seen, so a
  change of `slices` slides the cuts and brings a new one in at the far edge, and nothing jumps. Slice j lies between
  cut j - 1 and cut j (slice 0 before cut 0, the last after cut MOST).
- **The slide.** Slice j slides along the cuts by `shift * share * rise(u)` of the fitted height (`span` in
  `sensorium/effects/nystagmus.py`), where share, from -1 to 1, is from the hash of j, the cycle's number and the seed.
- **The lag.** Slice j shows the picture from `lag * r * rise(u)` seconds ago, r from 0 to 1 from the hash, so that
  slices lag against each other in time, and not at all at a cycle's start and end. The picture shown is the newest
  frame taken in at or before that moment, or the oldest kept if none is that old. The frames of the last `lag`
  seconds, and the one just before them, are kept as memory for one render, as `tracers` keeps its copies: a time
  that goes back, or a step of more than JUMP seconds, starts the memory again from the frame in hand.
- **The read.** Each slice is the picture (or its past frame) read at the slid points with `sensorium/warp.py`, in
  linear light, mirrored at the edges. A cut is crisp, antialiased over one pixel: a pixel's share of each slice is how
  much of a pixel-wide strip across the cut, centred on the pixel, lies in that slice.

At `shift` 0 and `lag` 0, and at the very start and end of each cycle, it returns the very array.

Photosensitivity. The slide brightens and darkens nothing, but the count of flashes cannot tell a slide from a flash:
a block that holds a strong edge fills with the other side of the edge as a slice slides past, and empties as it comes
back. The raised cosine and the floor of `cycle`, 2 seconds, keep each point to one swing out and back in a cycle, at
most one every 2 seconds. The effect does not set `flicker`; `tests/test_scenery_slicing.py` counts the flashing.

Not built yet: slices in other shapes than straight bands (the entry's spirals and interlocking patterns), slices that
leave a gap or go dark between them, and cuts that follow things in the picture.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.nystagmus import span
from sensorium.lattice import grain_hash
from sensorium.warp import sample

# The cuts are numbered 0 to MOST. `slices` reaches 20, and a cut may move half a part either way, so cut 21 can lie
# just inside the frame's far edge; cut 0 just inside its first edge.
MOST = 21

# The small allowance that puts a frame meant to start a cycle into that cycle (as ALLOWANCE in nystagmus.py).
ALLOWANCE = 1e-6

# A step of time longer than this, in seconds, starts the memory again. The longest lag is 0.5 seconds.
JUMP = 1.0

# A frame this many seconds after the moment a slice wants is taken to be at it. Frame times are divisions.
EDGE = 1e-9

# The hash's last term for each draw.
SHARE, CUT, DELAY = 0, 1, 2


def phase(seconds: float, cycle: float) -> tuple[int, float]:
    """Which cycle a moment is in, `n` (0 for the first), and how far through it, `u`, from 0 up to but not reaching
    1. The half puts 0 seconds at the middle of cycle 0."""
    s = seconds / cycle + 0.5
    n = math.floor(s + ALLOWANCE)
    return n, max(s - n, 0.0)


def rise(u: float) -> float:
    """The slide's share of its full size through a cycle: a raised cosine, 0 at the start and end and 1 at the
    middle."""
    return (1.0 - math.cos(2.0 * math.pi * u)) / 2.0


def unit(number: int, cycle_number: int, seed: int, k: int) -> float:
    """The hash of a slice's or a cut's number, the cycle's number and the seed, as a number from 0 up to 1."""
    return float(grain_hash(number, 0, cycle_number, seed, k)) / 2.0**32


def cuts(cycle_number: int, slices: float, uneven: float, seed: int) -> list[float]:
    """Where cuts 0 to MOST lie in cycle `cycle_number`, as parts of the frame's length across the cuts from its
    first corner (0) to its last (1). They never cross: each moves by at most half a part."""
    return [(k + uneven * 0.5 * (2.0 * unit(k, cycle_number, seed, CUT) - 1.0)) / slices for k in range(MOST + 1)]


def shares(cycle_number: int, seed: int) -> list[float]:
    """Each slice's share of the slide, from -1 to 1, for slices 0 to MOST + 1."""
    return [2.0 * unit(j, cycle_number, seed, SHARE) - 1.0 for j in range(MOST + 2)]


def delays(cycle_number: int, seed: int) -> list[float]:
    """Each slice's share of the lag, from 0 to 1, for slices 0 to MOST + 1."""
    return [unit(j, cycle_number, seed, DELAY) for j in range(MOST + 2)]


@register
class ScenerySlicing(Effect):
    name = "scenery-slicing"
    title = "Scenery slices"
    summary = "The view is cut by straight lines into slices that slide apart slowly and come back together, cut in other places each time."
    params = (
        Param(
            "shift",
            0.0,
            0.1,
            0.0,
            "How far a slice slides at most, as a part of the picture's fitted height (the height of the largest 16 by "
            "9 frame that fits inside it). Each slice slides its own share of it, either way. At 0 nothing slides.",
            strength=True,
        ),
        Param(
            "slices",
            2.0,
            20.0,
            8.0,
            "How many slices the frame is cut into across the cuts. Raising it makes the slices narrower.",
        ),
        Param(
            "uneven",
            0.0,
            1.0,
            0.5,
            "How far each cut may lie from even spacing, as a share of half a slice. At 0 every slice is as wide as the "
            "others.",
        ),
        Param(
            "angle",
            0.0,
            180.0,
            0.0,
            "The direction of the cuts, in degrees. At 0 they are level and the slices slide sideways; at 90 they are "
            "upright and the slices slide up and down.",
        ),
        Param(
            "cycle",
            2.0,
            20.0,
            6.0,
            "The seconds of one drift apart and back together. At the start and end of each the picture is whole, and "
            "the cuts then move to new places.",
            steady=True,
        ),
        Param(
            "lag",
            0.0,
            0.5,
            0.0,
            "How far behind, in seconds, a slice may show the picture: each slice lags by its own share of it at the "
            "height of a cycle, so slices show different moments. At 0 every slice shows the frame in hand.",
            strength=True,
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))
        # The frames of the last `lag` seconds, oldest first: [seconds, the frame, its linear light or None].
        self.kept: list[list] = []

    def take_in(self, frame: np.ndarray, seconds: float, lag: float) -> None:
        """Keeps the frame, and lets go of every frame older than the newest one at or before `lag` seconds ago."""
        kept = self.kept
        if kept and (seconds < kept[-1][0] or seconds - kept[-1][0] > JUMP):
            kept.clear()
        kept.append([seconds, frame, None])
        while len(kept) >= 2 and kept[1][0] <= seconds - lag + EDGE:
            kept.pop(0)

    def past(self, moment: float) -> list:
        """The kept frame shown for a moment: the newest at or before it, or the oldest kept."""
        chosen = self.kept[0]
        for entry in self.kept:
            if entry[0] <= moment + EDGE:
                chosen = entry
        if chosen[2] is None:
            chosen[2] = srgb_to_linear(chosen[1])
        return chosen

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        still = self.context.fps is None
        seconds = 0.0 if still else info.seconds
        lag = 0.0 if still else values["lag"]
        if not still:
            self.take_in(frame, seconds, lag)
        shift = values["shift"]
        if shift == 0.0 and lag == 0.0:
            return frame
        n, u = phase(seconds, values["cycle"])
        height_now = rise(u)
        if height_now == 0.0:
            return frame
        height, width = frame.shape[:2]
        angle = math.radians(values["angle"])
        along = (math.cos(angle), math.sin(angle))  # the direction of the cuts, and of the slide
        across = (-math.sin(angle), math.cos(angle))
        x = np.arange(width, dtype=np.float64)[None, :]
        y = np.arange(height, dtype=np.float64)[:, None]
        # Each pixel's place across the cuts, in pixels from the frame's middle; the frame runs from -reach to reach.
        p = (x - (width - 1) / 2.0) * across[0] + (y - (height - 1) / 2.0) * across[1]
        p = np.broadcast_to(p, (height, width))
        reach = (width * abs(across[0]) + height * abs(across[1])) / 2.0
        cut = [-reach + 2.0 * reach * c for c in cuts(n, values["slices"], values["uneven"], self.seed)]
        bounds = [-math.inf, *cut, math.inf]
        side = span(height, width)
        share, delay = shares(n, self.seed), delays(n, self.seed)
        linear = None
        total = np.zeros((height, width, 3))
        for j in range(MOST + 2):
            low, high = bounds[j], bounds[j + 1]
            if not high > low or high < -reach - 1.0 or low > reach + 1.0:
                continue
            here = (p > low - 0.5) & (p < high + 0.5)
            if not here.any():
                continue
            at = p[here]
            weight = np.clip(at - low + 0.5, 0.0, 1.0) - np.clip(at - high + 0.5, 0.0, 1.0)
            if lag > 0.0:
                source = self.past(seconds - lag * delay[j] * height_now)[2]
            else:
                linear = srgb_to_linear(frame) if linear is None else linear
                source = linear
            slide = shift * share[j] * height_now * side
            ys, xs = np.nonzero(here)
            # The slice moved by `slide` along the cuts: each pixel reads the picture from behind its move.
            read = sample(source, xs - slide * along[0], ys - slide * along[1], edge="mirror")
            total[ys, xs] += weight[:, None] * read
        return np.clip(linear_to_srgb(total), 0.0, 1.0)

