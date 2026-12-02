"""Counting flashes in a clip.

The limit comes from the general-flash threshold of WCAG 2.x, success criterion 2.3.1: no more than three
flashes in any one second, where a flash is a pair of opposing changes in relative luminance of 0.1 or more
(a tenth of the range) whose darker end is under 0.8, and where the rule applies only to a flash over a large
enough part of the picture. Here a grid of blocks stands in for that rule about area: each block of the grid
is counted by itself, and the picture is over the area rule when a quarter of the blocks or more flash more
than three times in one second. This is a first try. It has not been checked against any established flash
tester, and the grid, the quarter and the stricter project line below (`over`) are chosen here, not taken from
the standard.

Not counted: saturated red. WCAG's red-flash rule is a separate test on the share of the picture that is
saturated red, and nothing here measures it.

The module does three things: `block_luminance` turns a frame into the luminance of each block of a grid,
`swings` finds the changes in a series of luminance, and `count` turns the series of every block into the
figures that the limit is judged on. `measure` joins them for a clip of frames, and `Counter` does the same
for frames that are handed over one at a time, as the render writes them.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

import numpy as np

from sensorium.colour import LUMINANCE, srgb_to_linear

GRID = (18, 32)  # blocks: rows, columns
THRESHOLD = 0.1  # the smallest change in relative luminance that is a swing
DARK = 0.8  # a swing counts only if its darker end is under this
LIMIT = 3.0  # flashes in one second that a block may not exceed
AREA = 0.25  # the part of the blocks that, flashing over the limit, breaks the area rule


# What each 8-bit value of each channel adds to luminance, already multiplied by the channel's weight.
_TABLES = srgb_to_linear(np.arange(256) / 255.0)[None, :] * LUMINANCE[:, None]


def _overlaps(length: int, parts: int) -> np.ndarray:
    """For `parts` equal stretches of a line of `length` pixels, how much of each pixel each stretch covers,
    in units of one `parts`th of a pixel. Stretch `k` runs from `k * length / parts` to `(k + 1) * length /
    parts` pixels, that is from `k * length` to `(k + 1) * length` of those units, and pixel `i` from `i * parts`
    to `(i + 1) * parts`. Whole numbers, so the rest of the arithmetic loses nothing here."""
    pixel_start = np.arange(length)[None, :] * parts
    part_start = np.arange(parts)[:, None] * length
    covered = np.minimum(pixel_start + parts, part_start + length) - np.maximum(pixel_start, part_start)
    return np.maximum(covered, 0).astype(np.float64)


def block_luminance(frame: np.ndarray, grid: tuple[int, int] = GRID) -> np.ndarray:
    """The mean relative luminance of each block of `grid` (rows, columns) over a frame.

    `frame` is uint8 sRGB, height by width by 3. The luminance of every pixel is taken first, in linear light,
    and then each block's value is the mean of it over the block's area, so that fine texture counts by the
    light it gives and not by its coded values. Block `(r, c)` covers rows `r * h / R` to `(r + 1) * h / R` and
    columns `c * w / C` to `(c + 1) * w / C` as real numbers; a pixel partly inside counts by the part inside.
    Returns float64, rows by columns."""
    frame = np.asarray(frame)
    if frame.dtype != np.uint8 or frame.ndim != 3 or frame.shape[2] != 3 or frame.shape[0] < 1 or frame.shape[1] < 1:
        raise ValueError(f"a frame is uint8, height by width by 3, not {frame.dtype} {frame.shape}")
    rows, cols = grid
    if rows < 1 or cols < 1:
        raise ValueError(f"a grid has at least one block each way, not {grid}")
    height, width = frame.shape[:2]
    luminance = _TABLES[0][frame[..., 0]] + _TABLES[1][frame[..., 1]] + _TABLES[2][frame[..., 2]]
    if height % rows == 0 and width % cols == 0:
        return luminance.reshape(rows, height // rows, cols, width // cols).mean(axis=(1, 3))
    # Each block's light is the sum of its pixels' luminance times the part of the pixel inside, and its area
    # is height * width of those units: whole-number weights, one division at the end.
    return (_overlaps(height, rows) @ luminance @ _overlaps(width, cols).T) / (height * width)


def swings(series: np.ndarray, threshold: float = THRESHOLD, dark: float = DARK) -> np.ndarray:
    """True at each frame where a swing is completed, for luminance over time along axis 0 (any further shape).

    Before the first swing the highest and lowest values so far are followed. A swing is a rise of `threshold`
    or more from the lowest whose lower end is under `dark`, or a fall of `threshold` or more from the highest
    whose lower end is under `dark`. After a rise the peak is followed, and a swing is a fall of `threshold`
    or more from it to a value under `dark`. After a fall the trough is followed, and a swing is a rise of
    `threshold` or more from it where the trough is under `dark`. The loop is over frames only."""
    series = np.asarray(series, dtype=np.float64)
    found = np.zeros(series.shape, dtype=bool)
    if len(series) == 0:
        return found
    shape = series.shape[1:]
    direction = np.zeros(shape, dtype=np.int8)  # 0 no swing yet, 1 after a rise, -1 after a fall
    high = low = pivot = series[0].copy()
    for index, value in enumerate(series):
        start = direction == 0
        up, down = direction == 1, direction == -1
        high = np.where(start, np.maximum(high, value), high)
        low = np.where(start, np.minimum(low, value), low)
        rise = start & (value - low >= threshold) & (low < dark)
        fall = start & ~rise & (high - value >= threshold) & (value < dark)
        after_rise = up & ~(value > pivot) & (pivot - value >= threshold) & (value < dark)
        after_fall = down & ~(value < pivot) & (value - pivot >= threshold) & (pivot < dark)
        swung_down = fall | after_rise
        swung_up = rise | after_fall
        # Between swings the peak or the trough moves with the value.
        pivot = np.where(up & (value > pivot) | down & (value < pivot), value, pivot)
        pivot = np.where(swung_down | swung_up, value, pivot)
        direction = np.where(swung_up, 1, np.where(swung_down, -1, direction)).astype(np.int8)
        found[index] = swung_down | swung_up
    return found


@dataclass(frozen=True)
class FlashCount:
    """What a clip's flashing comes to, with the count from `count`. The seconds are where a one-second window
    starts."""
    frames: int  # how many frames were counted
    worst_block: float  # the most flashes any one block makes in any window
    worst_block_at: float  # the second at which that window starts
    worst_share: float  # the largest part of the blocks, 0 to 1, that make more than LIMIT flashes in one window
    worst_share_at: float  # the second at which that window starts
    whole_frame: float  # the most flashes in any window of the mean of all blocks, counted as one series
    over: bool  # worst_block > LIMIT: the project's own line, stricter than the area rule
    over_area: bool  # worst_share >= AREA


def _in_windows(found: np.ndarray, ends: np.ndarray) -> np.ndarray:
    """The swings in each window, along axis 0: window `i` holds frames `i` up to `ends[i]`."""
    sums = np.concatenate([np.zeros((1, *found.shape[1:]), dtype=np.int64), np.cumsum(found, axis=0, dtype=np.int64)])
    return sums[ends] - sums[: len(found)]


def count(luminance: np.ndarray, fps: float | None = None, times: np.ndarray | None = None) -> FlashCount:
    """The flashing of a clip, from its luminance by frame, row and column (what `block_luminance` gives, one
    per frame). Give `fps`, or `times` (the second of each frame, not decreasing), and not both. A window
    starts at every frame `i` and holds the frames `j >= i` whose second is before `times[i] + 1`, less a
    billionth to leave out the frame that lies exactly a second on. A block's flashes in a window are its
    swings in it divided by 2."""
    if (fps is None) == (times is None):
        raise ValueError("give exactly one of fps and times")
    luminance = np.asarray(luminance, dtype=np.float64)
    if luminance.ndim != 3:
        raise ValueError(f"luminance is frames by rows by columns, not shape {luminance.shape}")
    frames = len(luminance)
    if times is None:
        if not fps > 0:
            raise ValueError(f"fps is more than 0, not {fps}")
        times = np.arange(frames) / fps
    else:
        times = np.asarray(times, dtype=np.float64)
        if times.shape != (frames,):
            raise ValueError(f"times holds one second for each of the {frames} frames, not shape {times.shape}")
        if (np.diff(times) < 0).any():
            raise ValueError("times do not decrease")
    if frames < 2:
        return FlashCount(frames, 0.0, 0.0, 0.0, 0.0, 0.0, False, False)
    ends = np.searchsorted(times, times + 1 - 1e-9, side="left")
    flashes = _in_windows(swings(luminance.reshape(frames, -1)), ends) / 2  # windows by blocks
    share = (flashes > LIMIT).mean(axis=1)
    whole = _in_windows(swings(luminance.mean(axis=(1, 2))), ends) / 2
    at_block, at_share = int(flashes.max(axis=1).argmax()), int(share.argmax())
    worst_block, worst_share = float(flashes[at_block].max()), float(share[at_share])
    return FlashCount(
        frames=frames,
        worst_block=worst_block,
        worst_block_at=float(times[at_block]),
        worst_share=worst_share,
        worst_share_at=float(times[at_share]),
        whole_frame=float(whole.max()),
        over=worst_block > LIMIT,
        over_area=worst_share >= AREA,
    )


class Counter:
    """The count of a clip whose frames arrive one at a time. `add` takes a frame (as `block_luminance` takes it)
    and keeps only its block luminance, 18 by 32 numbers of 8 bytes, so a long clip is not held in memory.
    `result(fps)` is the `FlashCount` of the frames added so far, and is what `count` gives for them. With no
    frame added it gives zeros, as `measure` does for no frames."""

    def __init__(self) -> None:
        self._blocks: list[np.ndarray] = []

    def add(self, frame: np.ndarray) -> None:
        self._blocks.append(block_luminance(frame))

    def result(self, fps: float) -> FlashCount:
        return count(np.array(self._blocks).reshape(-1, *GRID), fps=fps)


def measure(frames: Iterable[np.ndarray], fps: float) -> FlashCount:
    """The count for an iterable of frames (uint8 sRGB, as `block_luminance` takes them) at `fps`. Only the
    luminance of each block is kept, so a long clip is not held in memory."""
    counter = Counter()
    for frame in frames:
        counter.add(frame)
    return counter.result(fps)
