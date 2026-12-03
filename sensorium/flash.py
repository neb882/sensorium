"""Counting flashes in a clip.

The limit comes from the general-flash threshold of WCAG 2.2, success criterion 2.3.1
(https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold, and the definition of the general flash and red flash
thresholds, https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds): no more than three flashes in any
one second, where a flash is a pair of opposing changes in relative luminance of 0.1 or more (a tenth of the range)
whose darker end is under 0.8, and where the rule applies only to a flash over enough of the picture. WCAG's area is a
quarter of any 10-degree part of the field of view, which it gives as 341 by 256 pixels of a 1024 by 768 screen seen
at a typical distance.

Here a grid of blocks stands in for the picture, and the area follows that definition (FL-05). A window is 6 by 6 of
the 18 by 32 blocks, at every position on the grid one block apart: 13 by 27 windows. In one second a window's
flashes are the flashes of its 9th most-flashing block (a quarter of its 36 blocks): at least a quarter of the window
flashes that often. By visual angle, a quarter of a 10-degree field on a frame that fills a 24-inch screen at 60 cm
is about 10 blocks of the 576, and on a 27-inch screen about 7.9, so the window holds 36 blocks and counts its 9th.
The blocks need not flash together, which counts on the side of too much. The clip is over (`over`) when a window
flashes more than three times in one second. A second rule is kept beside it: the picture breaks the share rule (`over_area`) when a quarter of all the blocks or
more flash more than three times in one second. The one-block figure (`worst_block`) is printed and decides nothing.
The count has not been checked against any established flash tester, and the frame is taken to fill the screen: on a
smaller screen the same flash covers less of the field of view.

Not counted: saturated red. WCAG's red-flash rule is a separate test on the share of the picture that is
saturated red, and nothing here measures it.

A second, fine count sees patterns smaller than a block (FL-06). A block's light is the mean of its pixels, so stripes
a few pixels wide that reverse every frame count 0.0 on the 18 by 32 grid. WCAG excuses only patterns whose elements
are under 0.1 degree: "flashing that is a fine, balanced, pattern such as white noise or an alternating checkerboard
pattern with "squares" smaller than 0.1 degree (of visual field at typical viewing distance) on a side does not violate
the thresholds" (the definition of the thresholds, above). At 60 cm, 0.1 degree is 1.05 mm, which on a 1080-line frame
that fills a 24-inch 16:9 screen is 3.8 pixels, and on a 27-inch screen 3.4. So the fine count cuts the frame into
cells of a 270th of its height (4 pixels at 1080 lines, about 0.1 degree; `fine_grid`) and a fine block is 2 by 2 cells (8 pixels,
about 0.2 degree), one at every cell. A balanced pattern whose elements are 4 pixels or less at 1080 lines (0.1 degree
or less) holds as much light as dark in every fine block and does not swing it; one with larger elements swings some
fine blocks: stripes 8 pixels wide swing half of them at the worst phase. Blocks of 0.2 degree and not 0.1 are chosen
so that white noise of single pixels averages out (WCAG's own example): a 4-pixel block of full-range grey noise swings
more than 3 times a second in 96% of the blocks, an 8-pixel one in 6% (measured for FL-06). A fine block's swings are
found by the same machine as a block's, and a window's flashes are counted as the coarse count counts them: the most
flashes that a quarter of the fine blocks of a window of FINE_WINDOW cells each way (90, the height of the coarse count's
window), at every cell, make in one second (`fine_area`). The fine count is over (`fine_over`) when that is more than three:
a quarter or more of a window's fine blocks flash more than three times in one second. Noise of grains 2 pixels or more
at 1080 lines is not averaged out, and is counted as a pattern.

The module does three things: `block_luminance` turns a frame into the luminance of each block of a grid,
`swings` finds the changes in a series of luminance, and `count` turns the series of every block into the
figures that the limit is judged on. `fine_blocks` and `FineCount` are the fine count. `measure` joins both counts for
a clip of frames, and `Counter` does the same for frames that are handed over one at a time, as the render writes them.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Iterable
from dataclasses import dataclass, replace

import numpy as np

from sensorium.colour import LUMINANCE, srgb_to_linear

GRID = (18, 32)  # blocks: rows, columns
THRESHOLD = 0.1  # the smallest change in relative luminance that is a swing
DARK = 0.8  # a swing counts only if its darker end is under this
LIMIT = 3.0  # flashes in one second that a window may not exceed
AREA = 0.25  # the part of all the blocks that, flashing over the limit, breaks the share rule
AREA_WINDOW = (6, 6)  # blocks, rows then columns: WCAG's 10-degree part on a frame that fills a desktop screen
AREA_RANK = 9  # a window's flashes are those of its 9th most-flashing block: a quarter of its 36 blocks
FINE_ROWS = 270  # cells down the frame for the fine count: 4 pixels at 1080 lines, about 0.1 degree (FL-06)
FINE_BLOCK = 2  # cells each way in a fine block: 8 pixels at 1080 lines, about 0.2 degree; one at every cell
FINE_WINDOW = 90  # cells each way in a fine window: a third of the height, the coarse window's height (6 of 18 blocks)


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


def _luminance(frame: np.ndarray) -> np.ndarray:
    """The relative luminance of every pixel of a frame (uint8 sRGB, height by width by 3), in linear light."""
    frame = np.asarray(frame)
    if frame.dtype != np.uint8 or frame.ndim != 3 or frame.shape[2] != 3 or frame.shape[0] < 1 or frame.shape[1] < 1:
        raise ValueError(f"a frame is uint8, height by width by 3, not {frame.dtype} {frame.shape}")
    return _TABLES[0][frame[..., 0]] + _TABLES[1][frame[..., 1]] + _TABLES[2][frame[..., 2]]


def block_luminance(frame: np.ndarray, grid: tuple[int, int] = GRID) -> np.ndarray:
    """The mean relative luminance of each block of `grid` (rows, columns) over a frame.

    `frame` is uint8 sRGB, height by width by 3. The luminance of every pixel is taken first, in linear light,
    and then each block's value is the mean of it over the block's area, so that fine texture counts by the
    light it gives and not by its coded values. Block `(r, c)` covers rows `r * h / R` to `(r + 1) * h / R` and
    columns `c * w / C` to `(c + 1) * w / C` as real numbers; a pixel partly inside counts by the part inside.
    Returns float64, rows by columns."""
    return _grid_mean(_luminance(frame), grid)


def _grid_mean(luminance: np.ndarray, grid: tuple[int, int]) -> np.ndarray:
    """`block_luminance` from the luminance of every pixel."""
    rows, cols = grid
    if rows < 1 or cols < 1:
        raise ValueError(f"a grid has at least one block each way, not {grid}")
    height, width = luminance.shape
    if height % rows == 0 and width % cols == 0:
        return luminance.reshape(rows, height // rows, cols, width // cols).mean(axis=(1, 3))
    # Each block's light is the sum of its pixels' luminance times the part of the pixel inside, and its area
    # is height * width of those units: whole-number weights, one division at the end.
    return (_overlaps(height, rows) @ luminance @ _overlaps(width, cols).T) / (height * width)


def fine_grid(height: int, width: int) -> tuple[int, int]:
    """The cells of the fine count on a frame of `height` by `width` pixels: FINE_ROWS rows, and columns enough to make
    the cells square, rounded up to a whole number of the grid's 32 columns (480 on a 16:9 frame, where the cells are
    square; elsewhere a cell is as wide as its height or a little narrower). The cells scale with the frame's height,
    and each block of GRID is a whole number of them, so that the page takes its blocks from its cells."""
    return FINE_ROWS, GRID[1] * max(1, -(-width * FINE_ROWS // (height * GRID[1])))  # whole numbers: a ceiling


def fine_blocks(frame: np.ndarray) -> np.ndarray:
    """The luminance of each fine block of a frame (as `block_luminance` takes it): the mean over FINE_BLOCK by
    FINE_BLOCK cells of `fine_grid`, one block at every cell, so (rows - 1) by (columns - 1) blocks. float64."""
    return _fine_from(_luminance(frame))


def _fine_from(luminance: np.ndarray) -> np.ndarray:
    cells = _grid_mean(luminance, fine_grid(*luminance.shape))
    sums = np.zeros((cells.shape[0] + 1, cells.shape[1] + 1))
    sums[1:, 1:] = cells.cumsum(axis=0).cumsum(axis=1)
    k = FINE_BLOCK
    return (sums[k:, k:] - sums[:-k, k:] - sums[k:, :-k] + sums[:-k, :-k]) / (k * k)


class _Swings:
    """The machine of `swings`, fed one value of each series at a time: `step(value)` gives True where a swing is
    completed at this value."""

    def __init__(self, threshold: float = THRESHOLD, dark: float = DARK) -> None:
        self.threshold, self.dark = threshold, dark
        self.direction = None  # 0 no swing yet, 1 after a rise, -1 after a fall

    def step(self, value: np.ndarray) -> np.ndarray:
        threshold, dark = self.threshold, self.dark
        if self.direction is None:
            self.direction = np.zeros(value.shape, dtype=np.int8)
            self.high = self.low = self.pivot = value.copy()
        direction, pivot = self.direction, self.pivot
        start = direction == 0
        up, down = direction == 1, direction == -1
        self.high = high = np.where(start, np.maximum(self.high, value), self.high)
        self.low = low = np.where(start, np.minimum(self.low, value), self.low)
        rise = start & (value - low >= threshold) & (low < dark)
        fall = start & ~rise & (high - value >= threshold) & (value < dark)
        after_rise = up & ~(value > pivot) & (pivot - value >= threshold) & (value < dark)
        after_fall = down & ~(value < pivot) & (value - pivot >= threshold) & (pivot < dark)
        swung_down = fall | after_rise
        swung_up = rise | after_fall
        # Between swings the peak or the trough moves with the value.
        pivot = np.where(up & (value > pivot) | down & (value < pivot), value, pivot)
        self.pivot = np.where(swung_down | swung_up, value, pivot)
        self.direction = np.where(swung_up, 1, np.where(swung_down, -1, direction)).astype(np.int8)
        return swung_down | swung_up


def swings(series: np.ndarray, threshold: float = THRESHOLD, dark: float = DARK) -> np.ndarray:
    """True at each frame where a swing is completed, for luminance over time along axis 0 (any further shape).

    Before the first swing the highest and lowest values so far are followed. A swing is a rise of `threshold`
    or more from the lowest whose lower end is under `dark`, or a fall of `threshold` or more from the highest
    whose lower end is under `dark`. After a rise the peak is followed, and a swing is a fall of `threshold`
    or more from it to a value under `dark`. After a fall the trough is followed, and a swing is a rise of
    `threshold` or more from it where the trough is under `dark`. The loop is over frames only."""
    series = np.asarray(series, dtype=np.float64)
    found = np.zeros(series.shape, dtype=bool)
    machine = _Swings(threshold, dark)
    for index, value in enumerate(series):
        found[index] = machine.step(value)
    return found


@dataclass(frozen=True)
class FlashCount:
    """What a clip's flashing comes to, with the count from `count`. The seconds are where a one-second window
    starts."""
    frames: int  # how many frames were counted
    worst_area: float  # the most flashes any window of AREA_WINDOW blocks makes in one second, over AREA_RANK of its blocks
    worst_area_at: float  # the second at which that window starts
    worst_block: float  # the most flashes any one block makes in any window
    worst_block_at: float  # the second at which that window starts
    worst_share: float  # the largest part of the blocks, 0 to 1, that make more than LIMIT flashes in one window
    worst_share_at: float  # the second at which that window starts
    whole_frame: float  # the most flashes in any window of the mean of all blocks, counted as one series
    over: bool  # worst_area > LIMIT: WCAG's line, with its area
    over_area: bool  # worst_share >= AREA: the share rule
    # The fine count (FL-06), from `Counter` and `measure`; `count` alone does not make it and leaves these at 0.
    fine_area: float = 0.0  # the most flashes that a quarter of the fine blocks of any fine window make in one second
    fine_area_at: float = 0.0  # the second at which that window starts
    fine_share: float = 0.0  # the largest part, 0 to 1, of the fine blocks of any fine window that make more than LIMIT flashes in one second
    fine_share_at: float = 0.0  # the second at which that window starts
    fine_over: bool = False  # fine_area > LIMIT, which is fine_share >= AREA


class FineCount:
    """The fine count of a clip whose frames arrive one at a time with their seconds (not decreasing): `add(blocks,
    seconds)` takes a frame's `fine_blocks`. Only the swings of the last second are kept. The window of one second
    ends at each frame and holds the frames after its second less 1, plus a billionth; the most it holds is the most
    that `count`'s windows, which start at each frame, hold (any run of frames inside one second lies in one window
    of each kind). `area` is the most flashes that AREA of the fine blocks of some FINE_WINDOW window, at every cell, make
    in one second (the fine count's `worst_area`); `share` is the largest part of a window's fine blocks that make more than
    LIMIT flashes; each `_at` is the second of the first frame of the window of time it was found in."""

    def __init__(self) -> None:
        self._machine = _Swings()
        self._held: deque[tuple[float, np.ndarray]] = deque()
        self._sums: np.ndarray | None = None
        self.share, self.share_at = 0.0, 0.0
        self._swings = 0  # the most swings that AREA of some window's fine blocks have made in one second
        self.area, self.area_at = 0.0, 0.0

    def add(self, blocks: np.ndarray, seconds: float) -> None:
        found = self._machine.step(np.asarray(blocks, dtype=np.float64))
        if self._sums is None:
            self._sums = np.zeros(found.shape, dtype=np.int32)
        self._held.append((seconds, found))
        self._sums += found
        while not self._held[0][0] > seconds - 1 + 1e-9:
            self._sums -= self._held.popleft()[1]
        share = window_share(self._sums, 2 * int(LIMIT) + 1)
        if share > self.share:
            self.share, self.share_at = share, self._held[0][0]
        # The most only rises: one more swing is tried until it is not reached, so a frame costs one sum or two.
        while window_share(self._sums, self._swings + 1) >= AREA:
            self._swings += 1
            self.area, self.area_at = self._swings / 2, self._held[0][0]


def window_share(swing_counts: np.ndarray, least: int) -> float:
    """The largest part, 0 to 1, of the fine blocks of any FINE_WINDOW by FINE_WINDOW window (at every block, held
    to the grid where it is smaller) whose swings in `swing_counts` are `least` or more. Whole numbers until the
    one division."""
    rows, cols = swing_counts.shape
    high, wide = min(FINE_WINDOW, rows), min(FINE_WINDOW, cols)
    sums = np.zeros((rows + 1, cols + 1), dtype=np.int32)
    sums[1:, 1:] = (swing_counts >= least).cumsum(axis=0, dtype=np.int32).cumsum(axis=1, dtype=np.int32)
    inside = sums[high:, wide:] - sums[:-high, wide:] - sums[high:, :-wide] + sums[:-high, :-wide]
    return int(inside.max()) / (high * wide)


def _in_windows(found: np.ndarray, ends: np.ndarray) -> np.ndarray:
    """The swings in each window, along axis 0: window `i` holds frames `i` up to `ends[i]`."""
    sums = np.concatenate([np.zeros((1, *found.shape[1:]), dtype=np.int64), np.cumsum(found, axis=0, dtype=np.int64)])
    return sums[ends] - sums[: len(found)]


def _areas(swing_counts: np.ndarray, window: tuple[int, int], rank: int) -> np.ndarray:
    """For each time window (axis 0) of `swing_counts` (time windows by rows by columns, whole numbers), the most swings
    that `rank` blocks of any one area window make: the largest k for which some window of `window` blocks, at any
    position one block apart, holds `rank` or more blocks with k swings or more. That is the largest, over the area
    windows, of each one's `rank`th largest count. Whole numbers throughout, so nothing is lost to rounding."""
    times, rows, cols = swing_counts.shape
    high, wide = window
    out = np.zeros(times, dtype=np.int64)
    most = int(swing_counts.max()) if swing_counts.size else 0
    for k in range(1, most + 1):
        at_least = (swing_counts >= k).astype(np.int32)
        # The number of such blocks in every window, from sums over the rows and then over the columns.
        sums = np.zeros((times, rows + 1, cols + 1), dtype=np.int32)
        sums[:, 1:, 1:] = at_least.cumsum(axis=1).cumsum(axis=2)
        inside = sums[:, high:, wide:] - sums[:, :-high, wide:] - sums[:, high:, :-wide] + sums[:, :-high, :-wide]
        reached = (inside >= rank).any(axis=(1, 2))
        if not reached.any():
            break
        out[reached] = k
    return out


def count(luminance: np.ndarray, fps: float | None = None, times: np.ndarray | None = None) -> FlashCount:
    """The flashing of a clip, from its luminance by frame, row and column (what `block_luminance` gives, one
    per frame). Give `fps`, or `times` (the second of each frame, not decreasing), and not both. A window
    starts at every frame `i` and holds the frames `j >= i` whose second is before `times[i] + 1`, less a
    billionth to leave out the frame that lies exactly a second on. A block's flashes in a window are its
    swings in it divided by 2, and an area window's are those of its AREA_RANK-th most-flashing block (`_areas`)."""
    if (fps is None) == (times is None):
        raise ValueError("give exactly one of fps and times")
    luminance = np.asarray(luminance, dtype=np.float64)
    if luminance.ndim != 3:
        raise ValueError(f"luminance is frames by rows by columns, not shape {luminance.shape}")
    if luminance.shape[1] < AREA_WINDOW[0] or luminance.shape[2] < AREA_WINDOW[1]:
        raise ValueError(f"a grid holds at least one window of {AREA_WINDOW[0]} by {AREA_WINDOW[1]} blocks, not {luminance.shape[1:]}")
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
        return FlashCount(frames, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, False, False)
    rows, cols = luminance.shape[1:]
    ends = np.searchsorted(times, times + 1 - 1e-9, side="left")
    swung = _in_windows(swings(luminance.reshape(frames, -1)), ends)  # time windows by blocks: swings
    flashes = swung / 2
    area = _areas(swung.reshape(frames, rows, cols), AREA_WINDOW, AREA_RANK) / 2
    share = (flashes > LIMIT).mean(axis=1)
    whole = _in_windows(swings(luminance.mean(axis=(1, 2))), ends) / 2
    at_area, at_block, at_share = int(area.argmax()), int(flashes.max(axis=1).argmax()), int(share.argmax())
    worst_area, worst_block, worst_share = float(area[at_area]), float(flashes[at_block].max()), float(share[at_share])
    return FlashCount(
        frames=frames,
        worst_area=worst_area,
        worst_area_at=float(times[at_area]),
        worst_block=worst_block,
        worst_block_at=float(times[at_block]),
        worst_share=worst_share,
        worst_share_at=float(times[at_share]),
        whole_frame=float(whole.max()),
        over=worst_area > LIMIT,
        over_area=worst_share >= AREA,
    )


class Counter:
    """The count of a clip of `fps` frames a second whose frames arrive one at a time. `add` takes a frame (as
    `block_luminance` takes it) and keeps its block luminance, 18 by 32 numbers of 8 bytes, and feeds its fine blocks
    to a `FineCount`, which keeps only the last second, so a long clip is not held in memory. `result()` is the
    `FlashCount` of the frames added so far: what `count` gives for their blocks, with the fine count's figures. With
    no frame added it gives zeros, as `measure` does for no frames."""

    def __init__(self, fps: float) -> None:
        if not fps > 0:
            raise ValueError(f"fps is more than 0, not {fps}")
        self.fps = fps
        self._blocks: list[np.ndarray] = []
        self._fine = FineCount()

    def add(self, frame: np.ndarray) -> None:
        luminance = _luminance(frame)
        self._fine.add(_fine_from(luminance), len(self._blocks) / self.fps)
        self._blocks.append(_grid_mean(luminance, GRID))

    def result(self) -> FlashCount:
        coarse = count(np.array(self._blocks).reshape(-1, *GRID), fps=self.fps)
        fine = self._fine
        return replace(
            coarse, fine_area=fine.area, fine_area_at=fine.area_at, fine_share=fine.share, fine_share_at=fine.share_at, fine_over=fine.area > LIMIT
        )


def measure(frames: Iterable[np.ndarray], fps: float) -> FlashCount:
    """The count for an iterable of frames (uint8 sRGB, as `block_luminance` takes them) at `fps`, both counts. Only
    the luminance of each block and the fine count's last second are kept, so a long clip is not held in memory."""
    counter = Counter(fps)
    for frame in frames:
        counter.add(frame)
    return counter.result()
