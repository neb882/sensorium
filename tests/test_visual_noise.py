"""Visual noise: the numbers behind its one-line summary.

Most checks run on a flat grey frame of 0.5, where whatever the effect adds is the grain alone.
"""

import numpy as np
import pytest

from conftest import make
from sensorium.effects import Context, FrameInfo, get_effect
from sensorium.effects.visual_noise import grain_hash

EFFECT = get_effect("visual-noise")

# Worked out by hand-running the hash's steps in plain Python whole numbers, each product cut with & 0xFFFFFFFF,
# and not with the effect's code. The inputs are (cx, cy, n, seed, k). The first is a fixed point of the hash.
PINNED = [
    ((0, 0, 0, 0, 0), 0),
    ((1, 0, 0, 0, 0), 1834104592),
    ((0, 1, 0, 0, 0), 3298878556),
    ((3, 5, 7, 11, 13), 2153372967),
    ((1000, 2000, 300, 123456789, 15), 3141065460),
]


def plain_hash(cx, cy, n, seed, k):
    """The hash again in plain Python whole numbers, cut to 32 bits by hand."""
    m = 0xFFFFFFFF
    x = ((cx * 0x9E3779B1) & m) ^ ((cy * 0x85EBCA77) & m) ^ ((n * 0xC2B2AE3D) & m) ^ ((seed * 0x27D4EB2F) & m) ^ ((k * 0x165667B1) & m)
    x ^= x >> 16
    x = (x * 0x7FEB352D) & m
    x ^= x >> 15
    x = (x * 0x846CA68B) & m
    return x ^ (x >> 16)


def plain_grain(cx, cy, n, seed, k):
    return (sum(plain_hash(cx, cy, n, seed, k + j) / 2**32 for j in range(4)) - 2) * 3**0.5


def grey(width=256, height=192):
    return np.full((height, width, 3), 0.5)


def values(amount=0.1, size=0.001, rate=24.0, colour=0.0):
    return {"amount": amount, "size": size, "rate": rate, "colour": colour}


def grain(amount=0.1, size=0.001, rate=24.0, colour=0.0, width=256, height=192, seed=0, index=0, fps=48.0):
    """What the effect adds to a flat grey frame, divided by the amount: the grain itself."""
    instance = make(EFFECT, width, height, fps=fps, seed=seed)
    out = instance.apply(grey(width, height), values(amount, size, rate, colour), FrameInfo(index, index / fps))
    return (out - 0.5) / amount


def correlation(a, b):
    return abs(np.corrcoef(a.ravel(), b.ravel())[0, 1])


@pytest.mark.parametrize("inputs, expected", PINNED)
def test_the_hash_is_pinned(inputs, expected):
    made = grain_hash(*inputs)
    assert made.dtype == np.uint32
    assert int(made) == expected


def test_the_hash_works_on_a_whole_grid_of_cells_at_once():
    cx, cy = np.arange(7)[None, :], np.arange(5)[:, None]
    made = grain_hash(cx, cy, 7, 11, 13)
    assert made.shape == (5, 7)
    assert all(int(made[y, x]) == int(grain_hash(x, y, 7, 11, 13)) for y in range(5) for x in range(7))


@pytest.mark.parametrize("amount", [0.05, 0.15])
def test_the_grain_has_a_mean_of_nothing_and_a_spread_of_the_amount(amount):
    added = grain(amount=amount) * amount
    assert abs(added.mean()) < 0.003
    assert added.std() == pytest.approx(amount, rel=0.03)


def test_every_pixel_of_a_cell_has_the_same_grain_and_neighbouring_cells_are_unrelated():
    cell = 4
    size = cell / 192  # worth 4 pixels at a height of 192
    g = grain(size=size)[..., 0]
    blocks = g.reshape(192 // cell, cell, 256 // cell, cell)
    assert (blocks == blocks[:, :1, :, :1]).all(), "a cell holds more than one grain"
    cells = blocks[:, 0, :, 0]
    assert correlation(cells[:, :-1], cells[:, 1:]) < 0.05, "neighbours along a row"
    assert correlation(cells[:-1], cells[1:]) < 0.05, "neighbours along a column"
    assert len(np.unique(cells)) > 0.99 * cells.size, "cells share grains"


def test_a_cell_cut_by_the_frame_edge_still_has_one_grain():
    g = grain(size=5 / 19, width=23, height=19, amount=0.1)[..., 0]  # cell 5: the last cell is 4 tall and 3 wide
    assert (g[15:, :5] == g[15, 0]).all() and (g[:5, 20:] == g[0, 20]).all()


def test_the_grain_is_new_by_the_step_of_the_rate_and_not_by_the_frame():
    # 48 frames a second at rate 24: a new pattern every two frames.
    a, b, c = (grain(rate=24.0, index=i) for i in range(3))
    assert np.array_equal(a, b)
    assert not np.array_equal(a, c) and correlation(a, c) < 0.05
    # At rate 12 it is every four frames.
    d = [grain(rate=12.0, index=i) for i in range(5)]
    assert all(np.array_equal(d[0], x) for x in d[1:4])
    assert not np.array_equal(d[0], d[4])


def test_a_still_picture_has_the_grain_of_step_0():
    instance = make(EFFECT, 64, 48, fps=None)
    out = instance.apply(grey(64, 48), values(), FrameInfo(0, 0.0))
    assert np.array_equal(out, make(EFFECT, 64, 48, fps=24.0).apply(grey(64, 48), values(), FrameInfo(0, 0.0)))


def test_with_no_colour_the_channels_stay_equal_and_with_all_of_it_they_are_unrelated():
    plain = grain(colour=0.0) * 0.1 + 0.5
    assert np.array_equal(plain[..., 0], plain[..., 1]) and np.array_equal(plain[..., 1], plain[..., 2])
    coloured = grain(colour=1.0)
    for a, b in [(0, 1), (0, 2), (1, 2)]:
        assert correlation(coloured[..., a], coloured[..., b]) < 0.05, (a, b)
    assert coloured.std() == pytest.approx(1.0, rel=0.03)


def test_half_a_colour_mixes_the_grey_with_the_own_grain():
    grey_only, own = grain(colour=0.0), grain(colour=1.0)
    assert np.allclose(grain(colour=0.5), 0.5 * grey_only + 0.5 * own)


def test_the_same_seed_gives_the_same_grain_and_another_seed_another():
    assert np.array_equal(grain(seed=3), grain(seed=3))
    assert not np.array_equal(grain(seed=3), grain(seed=4))
    assert correlation(grain(seed=3), grain(seed=4)) < 0.05


def test_the_seed_is_one_whole_number_below_2_to_the_31_from_the_effects_own_stream():
    seeds = {make(EFFECT, 8, 6, seed=s).seed for s in range(20)}
    assert len(seeds) == 20 and all(isinstance(s, int) and 0 <= s < 2**31 for s in seeds)


def test_the_same_size_gives_the_same_spread_at_twice_the_resolution_with_grains_twice_as_wide():
    small = grain(size=0.02, width=256, height=192, colour=1.0)
    large = grain(size=0.02, width=512, height=384, colour=1.0)
    assert large.std() == pytest.approx(small.std(), rel=0.05)

    def run_length(g):
        row = g[0, :, 0]
        return np.diff(np.flatnonzero(np.diff(row) != 0)).max()

    assert run_length(small) == 4 and run_length(large) == 8


def test_a_grain_is_never_under_a_pixel():
    # 0.001 of 192 rounds to 0, which is held at 1, so it is the grain of one pixel.
    assert np.array_equal(grain(size=0.001), grain(size=1 / 192))
    assert not np.array_equal(grain(size=0.001), grain(size=2 / 192))


def test_at_amount_0_the_frame_comes_back_as_it_is_whatever_the_rest():
    frame = grey()
    out = make(EFFECT, 256, 192, fps=24.0).apply(frame, values(amount=0.0, size=0.02, rate=60.0, colour=1.0), FrameInfo(5, 0.2))
    assert out is frame


def test_the_output_stays_in_range_and_the_input_is_not_written_into():
    frame = np.random.default_rng(1).random((60, 80, 3))
    copy = frame.copy()
    out = make(EFFECT, 80, 60, fps=24.0).apply(frame, values(amount=0.3, size=0.01, colour=0.5), FrameInfo(0, 0.0))
    assert np.array_equal(frame, copy)
    assert out.min() >= 0.0 and out.max() <= 1.0 and not np.array_equal(out, frame)


def test_a_pixel_gets_its_grain_added_to_its_own_value():
    frame = np.random.default_rng(2).random((30, 40, 3)) * 0.4 + 0.3  # far enough from 0 and 1 not to be held
    out = make(EFFECT, 40, 30, fps=24.0, seed=5).apply(frame, values(amount=0.05, size=0.1), FrameInfo(0, 0.0))
    flat = make(EFFECT, 40, 30, fps=24.0, seed=5).apply(np.full((30, 40, 3), 0.5), values(amount=0.05, size=0.1), FrameInfo(0, 0.0))
    assert np.allclose(out - frame, flat - 0.5)



@pytest.mark.parametrize("colour", [0.0, 0.5, 1.0])
def test_a_pixels_grain_is_the_formula_worked_in_plain_python(colour):
    width, height, size, amount = 60, 40, 3 / 40, 0.1  # cells of 3 pixels
    instance = make(EFFECT, width, height, fps=24.0, seed=9)
    seconds = 7 / 24 + 0.001  # step 7 at rate 24
    out = instance.apply(grey(width, height), values(amount, size, 24.0, colour), FrameInfo(0, seconds))
    for x, y in [(0, 0), (1, 2), (3, 0), (58, 39), (29, 17), (17, 38)]:
        cx, cy = x // 3, y // 3
        own = [plain_grain(cx, cy, 7, instance.seed, k) for k in (4, 8, 12)]
        expected = [0.5 + amount * ((1 - colour) * plain_grain(cx, cy, 7, instance.seed, 0) + colour * o) for o in own]
        assert out[y, x] == pytest.approx(expected, abs=1e-12), (x, y)


def test_a_grain_is_the_size_rounded_to_the_nearest_pixel():
    # 192 high: 2.4 pixels is a cell of 2 and 2.6 pixels is a cell of 3.
    for pixels, cell in [(2.4, 2), (2.6, 3)]:
        g = grain(size=pixels / 192)[..., 0]
        run = np.diff(np.flatnonzero(np.diff(g[0]) != 0))
        assert run.max() == cell, (pixels, cell)


@pytest.mark.parametrize("fps", [24.0, 25.0, 30.0, 50.0, 60.0, 30000 / 1001, 24000 / 1001])
def test_every_frame_gets_its_own_step_when_the_rate_is_the_frame_rate(fps):
    # Without the allowance in time_step, frame 123 at 30 frames a second lands on step 122 and the grain
    # stands still for a frame.
    from sensorium.effects.visual_noise import time_step

    assert [time_step(i / fps, fps) for i in range(3000)] == list(range(3000))
    assert [time_step(i / fps, fps / 2) for i in range(3000)] == [i // 2 for i in range(3000)]


def _flashes_a_second(series, threshold=0.1):
    """Flashes a second in one block's luminance: a swing is a rise or fall of the threshold or more with its
    darker end under 0.8, and two swings make a flash (the limit in WCAG 2.x, 2.3.1, is three a second)."""
    swings, direction, pivot, high, low = 0, 0, series[0], series[0], series[0]
    for value in series:
        if direction == 0:
            high, low = max(high, value), min(low, value)
            if value - low >= threshold and low < 0.8:
                direction, pivot, swings = 1, value, swings + 1
            elif high - value >= threshold and value < 0.8:
                direction, pivot, swings = -1, value, swings + 1
        elif direction == 1:
            if value > pivot:
                pivot = value
            elif pivot - value >= threshold and value < 0.8:
                direction, pivot, swings = -1, value, swings + 1
        else:
            if value < pivot:
                pivot = value
            elif value - pivot >= threshold and pivot < 0.8:
                direction, pivot, swings = 1, value, swings + 1
    return swings / 2


@pytest.mark.parametrize("grey", [0.5, 0.8])
def test_at_the_top_of_its_ranges_no_part_of_the_picture_flashes_more_than_three_times_a_second(grey):
    # The guard on this effect is the cap on the size of a grain (MAX_SIZE). At 0.02 this test counts about
    # seven flashes a second in nearly every block.
    from sensorium.colour import LUMINANCE, srgb_to_linear

    params = {p.name: p for p in EFFECT.params}
    height, width, fps, seconds = 360, 640, 24.0, 2
    instance = EFFECT(Context(width, height, fps, np.random.default_rng(1)))
    frame = np.full((height, width, 3), grey)
    values = {"amount": params["amount"].high, "size": params["size"].high, "rate": fps, "colour": 0.0}
    blocks = []
    for index in range(int(fps * seconds)):
        out = instance.apply(frame, values, FrameInfo(index, index / fps))
        luminance = srgb_to_linear(out) @ LUMINANCE
        blocks.append(luminance.reshape(18, height // 18, 32, width // 32).mean(axis=(1, 3)))
    series = np.stack(blocks).reshape(len(blocks), -1)
    worst = max(_flashes_a_second(series[:, block]) / seconds for block in range(series.shape[1]))
    assert worst <= 3.0, worst
