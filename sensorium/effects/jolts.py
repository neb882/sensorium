"""Sudden jolts: now and then the whole picture is knocked a small way in one direction and settles back.

Built to the subtle jittery shifts that reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part
A, gap 10) lists, beside slow blinks, as a deliriant staple that no built effect makes. The Effect Index has no entry
for it, so the effect takes a plain name, `index_entry` is False, and `built_to` says what it is built to. Standing of
every range and default: guessed (FX-30). Nobody has rated it.

How it works. The jolts are laid on the clip's seconds as `blinks` lays its blinks (`sensorium/effects/blinks.py`,
`Schedule` and `gap`), on a hash stream of their own: the first jolt starts at 0 seconds, and jolt n + 1 starts
`gap(n)` seconds after jolt n, `every` made up to `uneven` of itself longer or shorter by the hash of the jolt's number
and the effect's own seed. **The floor:** no gap is shorter than `floor_gap(settle)`, `settle + OPEN_AFTER` seconds and
never under MIN_GAP, 1 second, so that a jolt has settled and the picture has stood still for a moment before the
next.

A jolt knocks the picture by `size` of the frame's fitted height (`span` in `sensorium/effects/nystagmus.py`) at
once: the frame at the jolt's start shows the full knock. Then it dies away as a damped swing over `settle` seconds,
`knock(x) = exp(-DAMP * x) * cos(2 * pi * CYCLES * x)` with x the part of `settle` gone: it crosses back past the
picture's own place once, overshoots by about a sixth of the knock, and is back at its place at `settle`. Each jolt's
direction, all the way round, is from the hash of its number (on the stream after the gaps'). The picture is read at
the shifted points with `sensorium/warp.py` in linear light, mirrored at the edges.

Everything is a function of the frame's seconds and the seed. A still picture, which has no frame rate, comes back as
the very array, and so does every frame between jolts. `every`, `uneven` and `settle` set where the jolts fall and how
long each lasts, so each is steady: one value for a render.

Photosensitivity. A jolt brightens and darkens nothing, but the count of flashes cannot tell a knock from a flash: a
block that holds a strong edge fills with the other side of the edge at the knock and empties as it settles. The
floor keeps that to about one swing out and back a second. The effect does not set `flicker`; `tests/test_jolts.py`
counts the flashing.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.blinks import Schedule
from sensorium.effects.nystagmus import span
from sensorium.lattice import grain_hash
from sensorium.warp import grid, sample

# The shortest time from one jolt's start to the next, in seconds, whatever the other values.
MIN_GAP = 1.0

# The least time, in seconds, the picture stands still between one jolt settling and the next.
OPEN_AFTER = 0.5

# The shape of the swing as a jolt settles: how many whole swings fit in `settle` (three quarters: the picture
# crosses its place once, overshoots, and is back at its place at `settle`), and how fast it dies away.
CYCLES = 0.75
DAMP = 3.0

# The hash's last term for the direction; the gaps use 0.
DIRECTION = 1


def floor_gap(settle: float) -> float:
    """The shortest gap from one jolt's start to the next: the jolt and OPEN_AFTER seconds still after it, and never
    under MIN_GAP."""
    return max(MIN_GAP, settle + OPEN_AFTER)


def knock(since: float, settle: float) -> float:
    """How far the picture stands from its place `since` seconds after a jolt started, as a part of the knock: 1 at
    the start, a damped swing after, and 0 from `settle` on."""
    if since < 0.0 or since >= settle:
        return 0.0
    x = since / settle
    return math.exp(-DAMP * x) * math.cos(2.0 * math.pi * CYCLES * x)


def direction(number: int, seed: int) -> float:
    """The direction of jolt `number`, in radians, all the way round, from the hash."""
    return 2.0 * math.pi * float(grain_hash(0, 0, number, seed, DIRECTION)) / 2.0**32


@register
class Jolts(Effect):
    name = "jolts"
    title = "Sudden jolts"
    index_entry = False
    built_to = (
        "the subtle jittery shifts of the whole view that reply 032 (Part A, gap 10) lists as a deliriant staple, "
        "drawn as single knocks of the picture that settle back"
    )
    summary = "Now and then the whole picture is knocked a small way in one direction and settles back."
    flicker = False  # the floor on the gap between jolts keeps it to one knock a second (tests/test_jolts.py)
    params = (
        Param(
            "size",
            0.0,
            0.05,
            0.0,
            "How far a jolt knocks the picture, as a part of the picture's fitted height (the height of the largest "
            "16 by 9 frame that fits inside it). At 0 nothing moves.",
            strength=True,
        ),
        Param(
            "every",
            2.0,
            20.0,
            5.0,
            "The mean time, in seconds, from the start of one jolt to the start of the next. Lowering it makes jolts "
            f"come more often, but never less than {MIN_GAP:g} second apart, nor before the last has settled and "
            f"{OPEN_AFTER:g} second more has passed.",
            steady=True,
        ),
        Param(
            "uneven",
            0.0,
            1.0,
            0.5,
            "How much each gap between jolts may be longer or shorter than `every`, as a share of it, so that the "
            "jolts do not come evenly. At 0 every gap is the same.",
            steady=True,
        ),
        Param(
            "settle",
            0.1,
            1.5,
            0.5,
            "The seconds a jolt takes to settle back: the picture swings past its place once, by less, and is back "
            "at it by then.",
            steady=True,
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))
        self.schedule = Schedule(self.seed)

    def offset(self, seconds: float, values: dict[str, float]) -> tuple[float, float]:
        """How far the picture is moved at a moment, as parts of the fitted height along x and y."""
        settle = values["settle"]
        number, start = self.schedule.event(seconds, values["every"], values["uneven"], floor_gap(settle), 0.0)
        far = values["size"] * knock(seconds - start, settle)
        angle = direction(number, self.seed)
        return far * math.cos(angle), far * math.sin(angle)

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        if self.context.fps is None or values["size"] == 0.0:
            return frame
        dx, dy = self.offset(info.seconds, values)
        if dx == 0.0 and dy == 0.0:
            return frame
        height, width = frame.shape[:2]
        side = span(height, width)
        x, y = grid(height, width)
        # The picture moved by (dx, dy): each pixel reads the picture from behind its move.
        moved = sample(srgb_to_linear(frame), x - dx * side, y - dy * side, edge="mirror")
        return np.clip(linear_to_srgb(moved), 0.0, 1.0)
