"""The count of flashing: the luminance of blocks, the swings in a series, and the figures a clip comes to."""

from dataclasses import replace
from fractions import Fraction

import numpy as np
import pytest

from sensorium import flash
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.flash import AREA, AREA_RANK, AREA_WINDOW, DARK, GRID, LIMIT, THRESHOLD, FlashCount, block_luminance, count, measure, swings

ROWS, COLS = GRID


def grey_luminance(level):
    return float(srgb_to_linear(level / 255.0) * LUMINANCE.sum())


def frame_mean_luminance(frame):
    return float((srgb_to_linear(frame / 255.0) @ LUMINANCE).mean())


# ---------------------------------------------------------------------------------------------------------------
# block_luminance


def test_the_grid_is_18_rows_by_32_columns_and_the_limits_are_the_wcag_ones():
    assert GRID == (18, 32)
    assert (THRESHOLD, DARK, LIMIT, AREA) == (0.1, 0.8, 3.0, 0.25)
    # A window is 6 by 6 blocks, about a quarter of a 10-degree field on a desktop screen, and its count is a quarter of its blocks.
    assert AREA_WINDOW == (6, 6) and AREA_RANK == 9


@pytest.mark.parametrize("shape", [(36, 64), (37, 65), (100, 50), (18, 32)])
@pytest.mark.parametrize("level", [0, 1, 77, 128, 200, 255])
def test_a_flat_frame_gives_its_luminance_in_every_block(shape, level):
    out = block_luminance(np.full((*shape, 3), level, np.uint8))
    assert out.shape == GRID and out.dtype == np.float64
    assert np.abs(out - grey_luminance(level)).max() < 1e-9


@pytest.mark.parametrize("shape", [(36, 64), (37, 65), (100, 50)])
def test_white_is_exactly_1_and_black_exactly_0(shape):
    assert (block_luminance(np.full((*shape, 3), 255, np.uint8)) == 1.0).all()
    assert (block_luminance(np.zeros((*shape, 3), np.uint8)) == 0.0).all()


def test_each_channel_counts_by_its_own_weight_in_linear_light():
    for channel, weight in enumerate(LUMINANCE):
        frame = np.zeros((36, 64, 3), np.uint8)
        frame[..., channel] = 255
        assert np.abs(block_luminance(frame) - weight).max() < 1e-12
    frame = np.zeros((36, 64, 3), np.uint8)
    frame[..., 0] = 128
    assert np.abs(block_luminance(frame) - srgb_to_linear(128 / 255) * LUMINANCE[0]).max() < 1e-12


def test_the_weights_are_the_srgb_standards_red_green_and_blue_in_that_order():
    # The test above reads the weights from the same constant the count uses, so a swap of two would pass it.
    assert LUMINANCE.tolist() == [0.2126, 0.7152, 0.0722]


def test_a_chessboard_of_single_pixels_gives_the_light_it_sends_which_is_half_and_not_the_half_grey_value():
    board = ((np.indices((36, 64)).sum(axis=0) % 2) * 255).astype(np.uint8)
    out = block_luminance(np.repeat(board[..., None], 3, axis=2))
    assert np.abs(out - 0.5).max() < 1e-9
    # Taking luminance after shrinking the coded values would read 0.5 coded as 0.214 of the light.
    assert not np.isclose(out, 0.214, atol=0.01).any()


def test_a_frame_black_on_the_left_and_white_on_the_right_gives_blocks_of_exactly_0_and_1():
    frame = np.zeros((36, 64, 3), np.uint8)
    frame[:, 32:] = 255
    out = block_luminance(frame)
    assert (out[:, :16] == 0.0).all() and (out[:, 16:] == 1.0).all()


def test_a_line_inside_a_block_gives_that_block_the_part_of_it_that_is_white():
    # 48 columns over 32 blocks is 1.5 columns a block. Black for the first 10 columns: block 6 covers columns
    # 9 to 10.5, one black column and half a white one, so it holds a third of the light of white.
    frame = np.zeros((36, 48, 3), np.uint8)
    frame[:, 10:] = 255
    out = block_luminance(frame)
    assert (out[:, :6] == 0.0).all() and (out[:, 7:] == 1.0).all()
    assert np.abs(out[:, 6] - 1 / 3).max() < 1e-12
    # The same down the rows: 27 rows over 18 blocks is 1.5 rows a block, white from row 10 on.
    tall = np.zeros((27, 64, 3), np.uint8)
    tall[10:] = 255
    out = block_luminance(tall)
    assert (out[:6] == 0.0).all() and (out[7:] == 1.0).all()
    assert np.abs(out[6] - 1 / 3).max() < 1e-12


def test_a_pixel_partly_inside_a_block_counts_by_the_part_inside_worked_with_whole_fractions():
    rng = np.random.default_rng(3)
    frame = rng.integers(0, 256, (7, 3, 3), dtype=np.uint8)
    grid = (4, 5)
    light = srgb_to_linear(frame / 255.0) @ LUMINANCE
    out = block_luminance(frame, grid)
    assert out.shape == grid
    for r in range(grid[0]):
        for c in range(grid[1]):
            total = Fraction(0)
            for y in range(7):
                for x in range(3):
                    along_y = max(Fraction(0), min(Fraction(y + 1), Fraction((r + 1) * 7, grid[0])) - max(Fraction(y), Fraction(r * 7, grid[0])))
                    along_x = max(Fraction(0), min(Fraction(x + 1), Fraction((c + 1) * 3, grid[1])) - max(Fraction(x), Fraction(c * 3, grid[1])))
                    total += along_y * along_x * Fraction(float(light[y, x]))
            assert abs(float(total / (Fraction(7, grid[0]) * Fraction(3, grid[1]))) - out[r, c]) < 1e-12


def test_a_grid_of_another_size_is_taken():
    frame = np.zeros((4, 4, 3), np.uint8)
    frame[:2, :2] = 255
    assert np.array_equal(block_luminance(frame, (2, 2)), [[1.0, 0.0], [0.0, 0.0]])


@pytest.mark.parametrize("shape", [(1, 1), (7, 3), (5, 200), (333, 17)])
def test_odd_and_thin_frames_keep_their_own_mean_luminance_as_the_mean_of_the_blocks(shape):
    frame = np.random.default_rng(shape[0]).integers(0, 256, (*shape, 3), dtype=np.uint8)
    out = block_luminance(frame)
    assert out.shape == GRID
    assert abs(out.mean() - frame_mean_luminance(frame)) < 1e-9


def test_a_frame_smaller_than_the_grid_gives_every_block_the_pixel_it_lies_in():
    frame = np.array([[[0, 0, 0], [255, 255, 255]]], np.uint8)  # one row, two columns
    out = block_luminance(frame)
    assert (out[:, :16] == 0.0).all() and (out[:, 16:] == 1.0).all()


@pytest.mark.parametrize(
    "bad",
    [
        np.zeros((36, 64, 3), np.float64),
        np.zeros((36, 64, 3), np.uint16),
        np.zeros((36, 64, 3), np.int64),
        np.zeros((36, 64), np.uint8),
        np.zeros((36, 64, 4), np.uint8),
        np.zeros((36, 64, 1), np.uint8),
        np.zeros((2, 36, 64, 3), np.uint8),
        np.zeros((0, 64, 3), np.uint8),
        np.zeros((36, 0, 3), np.uint8),
    ],
    ids=["float", "uint16", "int", "2d", "four-channel", "one-channel", "4d", "no-rows", "no-columns"],
)
def test_a_frame_of_the_wrong_type_or_shape_raises(bad):
    with pytest.raises(ValueError):
        block_luminance(bad)


def test_a_grid_with_no_blocks_raises():
    with pytest.raises(ValueError):
        block_luminance(np.zeros((4, 4, 3), np.uint8), (0, 2))


# ---------------------------------------------------------------------------------------------------------------
# swings


def plain_swings(series, threshold=THRESHOLD, dark=DARK):
    """One series at a time in a plain loop: the state machine of the first measurement scripts."""
    out = [False] * len(series)
    if not len(series):
        return out
    direction, pivot, high, low = 0, series[0], series[0], series[0]
    for i, v in enumerate(series):
        if direction == 0:
            high, low = max(high, v), min(low, v)
            if v - low >= threshold and low < dark:
                direction, pivot, out[i] = 1, v, True
            elif high - v >= threshold and v < dark:
                direction, pivot, out[i] = -1, v, True
        elif direction == 1:
            if v > pivot:
                pivot = v
            elif pivot - v >= threshold and v < dark:
                direction, pivot, out[i] = -1, v, True
        else:
            if v < pivot:
                pivot = v
            elif v - pivot >= threshold and pivot < dark:
                direction, pivot, out[i] = 1, v, True
    return out


def test_a_rise_to_exactly_the_threshold_from_0_counts_and_one_a_step_short_of_it_does_not():
    assert swings(np.array([0.0, THRESHOLD])).tolist() == [False, True]
    assert swings(np.array([0.0, np.nextafter(THRESHOLD, 0)])).tolist() == [False, False]


def test_a_fall_from_1_to_exactly_the_dark_limit_does_not_count_and_one_a_step_under_it_does():
    assert swings(np.array([1.0, DARK])).tolist() == [False, False]
    assert swings(np.array([1.0, np.nextafter(DARK, 0)])).tolist() == [False, True]


def test_a_swing_whose_darker_end_is_over_the_dark_limit_never_counts_and_one_under_it_does():
    assert not swings(np.array([0.85, 0.95, 0.85, 0.95, 0.85])).any()
    assert swings(np.array([0.75, 0.95])).tolist() == [False, True]
    assert swings(np.array([0.95, 0.75])).tolist() == [False, True]


def test_a_slow_ramp_counts_once_and_never_again_while_it_keeps_its_direction():
    up = np.linspace(0.0, 1.0, 101)
    found = swings(up)
    assert found.sum() == 1 and np.flatnonzero(found)[0] == 10
    assert swings(up[::-1].copy()).sum() == 1  # from 1.0 down: the first fall under 0.8 by 0.1 or more, then none
    assert swings(np.concatenate([up, up[::-1]])).sum() == 2


def test_a_series_that_goes_up_and_down_counts_a_swing_at_each_turn_that_is_big_enough():
    series = np.array([0.0, 0.2, 0.2, 0.05, 0.3, 0.29, 0.19])
    # up at 0.2 (index 1), down at 0.05 (3), up at 0.3 (4), then a dip of 0.01 that is not a swing (5), then down
    # to 0.19, 0.11 under the peak (6)
    assert np.flatnonzero(swings(series)).tolist() == [1, 3, 4, 6]


def test_an_empty_series_gives_an_empty_array_and_a_single_value_gives_no_swing():
    assert swings(np.array([])).shape == (0,)
    assert swings(np.zeros((0, 5))).shape == (0, 5)
    assert swings(np.array([0.3])).tolist() == [False]


def test_a_series_of_any_further_shape_comes_back_in_the_same_shape():
    series = np.random.default_rng(0).random((40, 3, 4))
    out = swings(series)
    assert out.shape == series.shape and out.dtype == bool


def test_the_array_form_is_the_plain_loop_over_one_series_at_a_time_for_200_random_series():
    rng = np.random.default_rng(2026)
    total = 0
    for case in range(200):
        n = int(rng.integers(2, 80))
        blocks = int(rng.integers(1, 6))
        kind = case % 3
        if kind == 0:
            series = rng.random((n, blocks))
        elif kind == 1:  # a random walk, so that there are slow stretches
            series = np.clip(0.5 + np.cumsum(rng.normal(0, 0.06, (n, blocks)), axis=0), 0, 1)
        else:  # near the limits, on a grid of 0.05
            series = rng.integers(0, 21, (n, blocks)) / 20
        found = swings(series)
        for b in range(blocks):
            expected = plain_swings(list(series[:, b]))
            assert found[:, b].tolist() == expected, (case, b)
            total += sum(expected)
    assert total > 500


def test_the_threshold_and_the_dark_limit_can_be_given():
    series = np.array([0.0, 0.3, 0.0])
    assert swings(series, threshold=0.5).sum() == 0
    assert swings(series, threshold=0.2).sum() == 2
    assert swings(np.array([0.8, 0.95])).tolist() == [False, False]
    assert swings(np.array([0.8, 0.95]), dark=0.9).tolist() == [False, True]


# ---------------------------------------------------------------------------------------------------------------
# count


def flat_field(cycles, fps, seconds=4):
    n = round(seconds * fps)
    values = np.array([0.25 + 0.25 * (np.floor(i / fps * 2 * cycles + 1e-9) % 2) for i in range(n)])
    return np.broadcast_to(values[:, None, None], (n, ROWS, COLS)).copy()


@pytest.mark.parametrize("fps", [24, 30])
@pytest.mark.parametrize("cycles", [1, 2, 3, 4, 6])
def test_a_flat_field_that_steps_so_many_times_a_second_flashes_that_many_times_a_second(cycles, fps):
    result = count(flat_field(cycles, fps), fps=fps)
    assert result.frames == 4 * fps
    assert result.worst_area == cycles and result.worst_block == cycles
    assert result.whole_frame == cycles
    assert result.over == (cycles > 3)
    assert result.worst_share == (1.0 if cycles > 3 else 0.0)
    assert result.over_area == (cycles > 3)


def test_one_block_alone_at_6_cycles_a_second_is_not_over_either_rule_and_its_figure_is_kept():
    field = flat_field(6, 24)
    lone = field.copy()
    lone[:] = 0.25
    lone[:, 7, 11] = field[:, 0, 0]
    result = count(lone, fps=24)
    assert not result.over and not result.over_area
    assert result.worst_area == 0
    assert result.worst_block == 6
    assert result.worst_share == pytest.approx(1 / 576, abs=1e-15)
    assert result.whole_frame == 0.0


def test_the_share_rule_is_broken_at_a_quarter_of_the_blocks_and_not_a_block_short_of_it():
    field = np.full((96, ROWS, COLS), 0.25)
    toggle = flat_field(6, 24)[:, 0, 0]
    quarter = ROWS * COLS // 4
    for blocks, broken in ((quarter, True), (quarter - 1, False), (ROWS * COLS // 2, True)):
        lum = field.copy()
        lum.reshape(96, -1)[:, :blocks] = toggle[:, None]
        result = count(lum, fps=24)
        assert result.worst_share == pytest.approx(blocks / 576, abs=1e-12)
        assert result.over_area is broken, blocks
        assert result.over


def test_the_whole_frame_is_the_mean_of_the_blocks_counted_as_one_series():
    # Two halves that swap in step: every block flashes, the mean of all blocks does not move.
    toggle = flat_field(6, 24)[:, 0, 0]
    lum = np.zeros((96, ROWS, COLS))
    lum[:, :, :16] = toggle[:, None, None]
    lum[:, :, 16:] = (0.75 - toggle)[:, None, None]
    result = count(lum, fps=24)
    assert result.worst_block == 6 and result.whole_frame == 0.0 and result.worst_share == 1.0
    assert result.worst_area == 6 and result.over


# ---------------------------------------------------------------------------------------------------------------
# The area: a window of 6 by 6 blocks counts its 9th most-flashing block (FL-05)


def blocks_flashing(blocks, cycles=5, fps=24, seconds=3, others=None):
    """Luminance of a still grey 0.25 in which the `blocks` (row, column) step between 0.25 and 0.5 `cycles` times a
    second, and the blocks of `others` (a dict of (row, column) to cycles) at their own rates."""
    n = round(seconds * fps)
    lum = np.full((n, ROWS, COLS), 0.25)
    for block in blocks:
        lum[(slice(None), *block)] = flat_field(cycles, fps, seconds)[:, 0, 0]
    for block, rate in (others or {}).items():
        lum[(slice(None), *block)] = flat_field(rate, fps, seconds)[:, 0, 0]
    return lum


def square(top, left, high, wide):
    return [(r, c) for r in range(top, top + high) for c in range(left, left + wide)]


def test_one_block_flashing_5_times_a_second_is_not_over():
    result = count(blocks_flashing([(9, 16)]), fps=24)
    assert result.worst_block == 5 and result.worst_area == 0 and not result.over


EIGHT = square(3, 4, 2, 4)  # two rows of four, inside one window
NINE = EIGHT + [(3, 8)]  # and one more beside them: five columns, inside one window of 6 by 6


def test_9_blocks_inside_one_window_at_5_a_second_are_over_and_8_are_not():
    result = count(blocks_flashing(NINE), fps=24)
    assert result.worst_area == 5 and result.over and not result.over_area
    assert result.worst_area_at == pytest.approx(1 / 24, abs=1e-12)  # the first second to hold all ten flashes
    eight = count(blocks_flashing(EIGHT), fps=24)
    assert eight.worst_area == 0 and not eight.over and eight.worst_block == 5
    # The whole window flashing is the same as 9 of it.
    assert count(blocks_flashing(square(6, 10, 6, 6)), fps=24).worst_area == 5


def test_9_blocks_spread_so_that_no_window_holds_9_are_not_over():
    # Two rows of four, and one more 6 columns on from the first or 6 rows down: no window of 6 by 6 reaches both.
    for far in [(3, 10), (9, 4)]:
        result = count(blocks_flashing(EIGHT + [far]), fps=24)
        assert result.worst_block == 5 and result.worst_area == 0 and not result.over, far
    # The same, one block nearer, is inside a window: the window is 6 columns wide and 6 rows high, and no more.
    for near in [(3, 9), (8, 4)]:
        assert count(blocks_flashing(EIGHT + [near]), fps=24).worst_area == 5, near
    # 9 blocks in one row, end to end: a window holds 6 of them.
    assert count(blocks_flashing([(9, c) for c in range(9)]), fps=24).worst_area == 0


def test_the_windows_reach_every_corner_of_the_grid():
    # Each set fits only the window at the very corner: one position short of it misses a block.
    corners = {
        "bottom right": square(16, 28, 2, 4) + [(12, 26)],
        "top right": square(0, 28, 2, 4) + [(5, 26)],
        "bottom left": square(16, 0, 2, 4) + [(12, 5)],
    }
    for name, blocks in corners.items():
        assert count(blocks_flashing(blocks), fps=24).worst_area == 5, name


def test_a_window_flashes_as_often_as_its_9th_most_flashing_block():
    # 8 blocks at 5 a second and a 9th at 2: the window's count is 2. A 9th at 5 and the rest of the window at 2: 5.
    assert count(blocks_flashing(EIGHT, others={(3, 8): 2}), fps=24).worst_area == 2
    rest = {block: 2 for block in square(3, 4, 6, 6) if block not in NINE}
    assert count(blocks_flashing(NINE, others=rest), fps=24).worst_area == 5
    # 12 at 6, every other block of the window at 1: still the 9th, 6.
    result = count(blocks_flashing(square(0, 0, 2, 6), cycles=6, others={b: 1 for b in square(2, 0, 4, 6)}), fps=24)
    assert result.worst_area == 6


def reference_areas(swing_counts):
    """For each time window, the largest over every area window of its 9th largest count: each window sorted, in a
    plain loop."""
    out = []
    for counts in swing_counts:
        best = 0
        for top in range(ROWS - AREA_WINDOW[0] + 1):
            for left in range(COLS - AREA_WINDOW[1] + 1):
                inside = sorted(counts[top : top + AREA_WINDOW[0], left : left + AREA_WINDOW[1]].ravel(), reverse=True)
                best = max(best, inside[AREA_RANK - 1])
        out.append(best)
    return out


def test_the_window_count_is_the_9th_largest_of_every_window_sorted_on_random_counts():
    rng = np.random.default_rng(2026)
    counts = rng.integers(0, 9, (6, ROWS, COLS))
    counts[1] = 0
    counts[2, :, :] = rng.integers(0, 2, (ROWS, COLS)) * rng.integers(0, 12, (ROWS, COLS))  # sparse
    counts[3] = np.where(rng.random((ROWS, COLS)) < 0.05, 10, 0)  # a few high blocks, as grain makes
    got = flash._areas(counts, AREA_WINDOW, AREA_RANK).tolist()
    assert got == reference_areas(counts)
    assert got[1] == 0 and max(got) > 0


@pytest.mark.parametrize("fps", [12, 23.976, 24, 25, 29.97, 30, 60])
def test_fps_and_times_of_i_over_fps_give_the_same_count(fps):
    n = round(3 * fps)
    rng = np.random.default_rng(5)
    base = 0.2 + 0.3 * (np.arange(n) % 2)  # a swing at every frame after the first
    lum = np.broadcast_to(base[:, None, None], (n, ROWS, COLS)).copy()
    lum[:, :9] = rng.random((n, 9, COLS))  # the top half is random
    assert count(lum, fps=fps) == count(lum, times=np.arange(n) / fps)


@pytest.mark.parametrize("fps, window", [(12, 12), (23.976, 24), (24, 24), (25, 25), (29.97, 30), (30, 30), (60, 60)])
def test_a_window_holds_the_frames_that_start_before_a_second_has_passed(fps, window):
    # A swing at every frame but the first: a window of W frames holds W swings, and so W / 2 flashes. The frame
    # exactly one second after the start is not in the window. At 23.976 and 29.97 frames a second the window
    # holds 24 and 30 frames: the frame after them is at 1.001 s from the start and is out.
    n = 4 * window
    base = 0.2 + 0.3 * (np.arange(n) % 2)
    lum = np.broadcast_to(base[:, None, None], (n, ROWS, COLS)).copy()
    result = count(lum, fps=fps)
    assert result.worst_block == window / 2
    assert result.worst_block_at == pytest.approx(1 / fps, abs=1e-12)  # the first window to hold all of them
    assert result.whole_frame == window / 2


def test_uneven_times_by_hand():
    # One value toggling at every frame, so every frame after the first is a swing, at these seconds:
    #   frame  0    1    2    3    4    5
    #   second 0.0  0.1  0.2  0.9  1.0  1.5
    # A window starts at each frame and holds the frames before its start plus a second:
    #   from 0.0: frames 0 to 3 (frame 4 is at 1.0, a second on, and is out)     swings at 1, 2, 3 = 3, 1.5 flashes
    #   from 0.1: frames 1 to 4 (limit 1.1)                                       swings at 1, 2, 3, 4 = 4, 2.0 flashes
    #   from 0.2: frames 2 to 4 (limit 1.2, frame 5 at 1.5 is out)                3 swings, 1.5 flashes
    #   from 0.9: frames 3 to 5 (limit 1.9)                                       3 swings, 1.5 flashes
    #   from 1.0: frames 4 and 5                                                  2 swings, 1.0 flash
    #   from 1.5: frame 5                                                         1 swing, 0.5 flashes
    # The most is 2.0, in the window from 0.1. Taken at a steady rate instead the whole clip would be one
    # window of 5 swings, 2.5 flashes.
    base = 0.2 + 0.3 * (np.arange(6) % 2)
    lum = np.broadcast_to(base[:, None, None], (6, ROWS, COLS)).copy()
    times = np.array([0.0, 0.1, 0.2, 0.9, 1.0, 1.5])
    result = count(lum, times=times)
    assert (result.worst_block, result.worst_block_at, result.whole_frame) == (2.0, 0.1, 2.0)
    assert not result.over
    assert count(lum, fps=24).worst_block == 2.5


def test_a_clip_shorter_than_a_second_is_one_window_and_can_be_over_in_half_a_second():
    n = 12
    base = 0.2 + 0.3 * (np.arange(n) % 2)
    lum = np.broadcast_to(base[:, None, None], (n, ROWS, COLS)).copy()
    result = count(lum, fps=24)
    assert result.frames == 12 and result.worst_block == 11 / 2
    assert result.over and result.over_area and result.worst_share == 1.0


def test_no_frames_one_frame_and_half_a_second_of_frames_give_no_error():
    nothing = FlashCount(0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, False, False)
    assert count(np.zeros((0, ROWS, COLS)), fps=24) == nothing
    assert count(np.zeros((0, ROWS, COLS)), times=np.zeros(0)) == nothing
    assert measure([], 24) == nothing
    one = count(np.full((1, ROWS, COLS), 0.4), fps=24)
    assert one == FlashCount(1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, False, False)
    frames = [np.full((36, 64, 3), 100, np.uint8)] * 12
    half = measure(frames, 24)
    assert half.frames == 12 and not half.over


def test_exactly_one_of_fps_and_times_is_needed_and_times_must_fit_and_not_decrease():
    lum = np.zeros((4, ROWS, COLS))
    with pytest.raises(ValueError):
        count(lum)
    with pytest.raises(ValueError):
        count(lum, fps=24, times=np.arange(4) / 24)
    with pytest.raises(ValueError):
        count(lum, times=np.arange(3) / 24)
    with pytest.raises(ValueError):
        count(lum, times=np.array([0.0, 0.2, 0.1, 0.3]))
    with pytest.raises(ValueError):
        count(lum, fps=0)
    with pytest.raises(ValueError):
        count(np.zeros((4, ROWS)), fps=24)
    with pytest.raises(ValueError):
        count(np.zeros((4, 5, COLS)), fps=24)  # smaller than a window
    count(lum, times=np.array([0.0, 0.1, 0.1, 0.3]))  # equal seconds are allowed


def test_the_count_is_frozen():
    result = count(np.zeros((2, ROWS, COLS)), fps=24)
    with pytest.raises(Exception):
        result.over = True


def test_measure_is_the_count_of_the_blocks_of_each_frame():
    rng = np.random.default_rng(1)
    frames = [rng.integers(0, 256, (36, 64, 3), dtype=np.uint8) for _ in range(30)]
    expected = count(np.stack([block_luminance(f) for f in frames]), fps=30)
    assert replace(measure(iter(frames), 30), fine_area=0.0, fine_area_at=0.0, fine_share=0.0, fine_share_at=0.0, fine_over=False) == expected
    assert flash.measure is measure


# ---------------------------------------------------------------------------------------------------------------
# Counter


def noisy_frames(number, seed=2):
    """Frames that swing a lot, so that the counts under test are not all zero."""
    rng = np.random.default_rng(seed)
    return [np.full((36, 64, 3), 40 if rng.random() < 0.5 else 220, np.uint8) for _ in range(number)]


@pytest.mark.parametrize("number", [0, 1, 48])
def test_a_counter_gives_what_count_gives_on_the_same_frames(number):
    frames = noisy_frames(number)
    counter = flash.Counter(24)
    for frame in frames:
        counter.add(frame)
    expected = count(np.array([block_luminance(f) for f in frames]).reshape(-1, *GRID), fps=24)
    # The coarse figures are count's; the fine ones (FL-06) are the fine count's, which count leaves at 0.
    assert replace(counter.result(), fine_area=0.0, fine_area_at=0.0, fine_share=0.0, fine_share_at=0.0, fine_over=False) == expected
    assert expected.frames == number
    if number == 48:
        assert expected.worst_block > 0, "the 48 frames should swing, or this test says little"
    if number == 0:
        assert expected == FlashCount(0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, False, False)


def test_a_counter_keeps_the_block_luminance_and_not_the_frame_and_can_be_read_part_way():
    counter = flash.Counter(24)
    frame = np.full((36, 64, 3), 90, np.uint8)
    counter.add(frame)
    frame[:] = 200  # a frame changed after it was added changes nothing that was counted
    counter.add(frame)
    assert all(isinstance(held, np.ndarray) and held.shape == GRID for held in counter._blocks)
    assert np.abs(counter._blocks[0] - grey_luminance(90)).max() < 1e-9
    assert counter.result().frames == 2
    counter.add(frame)
    assert counter.result().frames == 3


# ---------------------------------------------------------------------------------------------------------------
# The fine count (FL-06): patterns smaller than a block. The frames are 1080 lines high, so that a cell is 4 pixels,
# and 512 wide (128 cells, square), which holds a whole fine window (90 cells) and keeps the test quick: the cells scale
# with the height.


def reversing(pattern, frames=31, fps=30):
    """A clip of `frames` frames at `fps` in which `pattern` (height by width, True for white) and its negative take
    turns, frame by frame."""
    white = np.where(pattern[..., None], np.uint8(255), np.uint8(0)) * np.ones(3, np.uint8)
    black = 255 - white
    return measure((white if i % 2 else black for i in range(frames)), fps)


def stripes(width, phase=0, across=True, size=(1080, 512)):
    """Stripes `width` pixels wide, shifted by `phase` pixels: upright if `across`, else lying."""
    rows, cols = np.indices(size)
    place = cols if across else rows
    return (place + phase) // width % 2 == 1


@pytest.mark.parametrize("width, phase", [(8, 0), (8, 2), (8, 4), (8, 5), (16, 0), (16, 6), (30, 0), (30, 13)])
def test_stripes_8_16_and_30_pixels_wide_at_1080_lines_that_reverse_every_frame_are_over_the_fine_count(width, phase):
    result = reversing(stripes(width, phase))
    assert result.fine_over and result.fine_share >= AREA and result.fine_area == 15.0


def test_lying_stripes_and_a_chessboard_of_8_pixel_squares_are_over_the_fine_count_too():
    assert reversing(stripes(8, 4, across=False)).fine_over
    rows, cols = np.indices((1080, 512))
    assert reversing((rows // 8 + cols // 8) % 2 == 1).fine_over


@pytest.mark.parametrize("width", [2, 4])
@pytest.mark.parametrize("phase", [0, 1, 2, 3])
def test_stripes_of_0_1_degree_or_less_are_not_seen_as_the_standard_excuses_them(width, phase):
    # 2 pixels at 1080 lines is about 0.05 degree, and 4 pixels about 0.1: every fine block (8 pixels) holds as much
    # light as dark, so the pattern is balanced in each.
    result = reversing(stripes(width, phase))
    assert result.fine_share == 0.0 and not result.fine_over


def test_white_noise_that_changes_every_frame_is_not_refused_by_the_fine_count():
    rng = np.random.default_rng(6)
    frames = (np.repeat(rng.integers(0, 256, (1080, 512, 1), dtype=np.uint8), 3, axis=2) for _ in range(31))
    result = measure(frames, 30)
    assert not result.fine_over and result.fine_share < AREA / 2, result
    assert not result.over and not result.over_area


def test_the_fine_count_is_a_window_s_share_and_only_the_last_second_counts():
    # A patch of 8-pixel stripes on a still grey frame: reversing every frame over 90 cells square (a window) it is
    # over; over a third of a window's width it is not; reversing at 3 flashes a second it is not.
    def clip(rows, cols, every=1, frames=31):
        grey = np.full((1080, 512, 3), 128, np.uint8)
        out = []
        for i in range(frames):
            frame = grey.copy()
            lit = stripes(8)[:rows, :cols] ^ bool(i // every % 2)
            frame[:rows, :cols] = np.where(lit[..., None], 255, 0)
            out.append(frame)
        return measure(out, 30)
    assert clip(360, 360).fine_over
    assert clip(360, 112).fine_share < AREA  # under a third of the window's width: under a third of its blocks
    slow = clip(360, 360, every=5, frames=60)  # 3 flashes a second at 30 frames a second
    assert not slow.fine_over and slow.fine_area == 3.0


def test_the_fine_grid_scales_with_the_height_and_keeps_cells_square():
    assert flash.fine_grid(1080, 1920) == (270, 480)
    assert flash.fine_grid(540, 960) == (270, 480)
    assert flash.fine_grid(1080, 512) == (270, 128)
    assert flash.fine_grid(1080, 480) == (270, 128)  # rounded up to a whole number of the 32 columns: cells a little narrower
    assert flash.fine_grid(1080, 1440) == (270, 384)  # 4:3, 360 square cells
    assert flash.fine_grid(36, 64) == (270, 480)
    assert flash.fine_blocks(np.zeros((1080, 1920, 3), np.uint8)).shape == (269, 479)
    grey = flash.fine_blocks(np.full((36, 64, 3), 128, np.uint8))
    assert np.abs(grey - grey_luminance(128)).max() < 1e-9
