"""Visual noise: the numbers behind its one-line summary.

Most checks run on a flat grey frame of 0.5, where whatever the effect adds is the grain alone.
"""

import zlib

import numpy as np
import pytest
from PIL import Image

from conftest import ROOT, make
from sensorium import flash
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.nystagmus import span
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects.visual_noise import BLUE, GREEN, GREY, KEEP, REACH, RED, grain_field, grain_hash, lay, srgb_slope, time_step
from sensorium.profile import parse_profile
from sensorium.render import render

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


def plain_draw(cx, cy, n, seed, k):
    return (sum(plain_hash(cx, cy, n, seed, k + j) / 2**32 for j in range(4)) - 2) * 3**0.5


def plain_grain(cx, cy, n, seed, k):
    """A cell's draw less the mean of the 3 by 3 draws centred on it, over the square root of 8 / 9."""
    mean = sum(plain_draw(cx + dx, cy + dy, n, seed, k) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    return (plain_draw(cx, cy, n, seed, k) - mean) / (8 / 9) ** 0.5


def grey(width=256, height=192):
    return np.full((height, width, 3), 0.5)


def values(amount=0.1, size=0.001, rate=24.0, colour=0.0):
    return {"amount": amount, "size": size, "rate": rate, "colour": colour, "patchy": 0.0}


def spread_at(level, amount):
    """The grain's spread in linear light at an sRGB-encoded `level`, worked out here from the rule in the module's
    first lines: `amount` times the slope of the sRGB curve, held to what keeps KEEP of the light and of the room to
    white at REACH spreads."""
    light = float(srgb_to_linear(level))
    return min(amount * float(srgb_slope(level)), (1.0 - KEEP) * min(light, 1.0 - light) / REACH)


def grain(amount=0.05, size=0.001, rate=24.0, colour=0.0, width=256, height=192, seed=0, index=0, fps=48.0):
    """What the effect adds to the light of a flat grey frame of 0.5, divided by the grain's spread there: the grain
    itself, held to REACH spreads."""
    instance = make(EFFECT, width, height, fps=fps, seed=seed)
    out = instance.apply(grey(width, height), values(amount, size, rate, colour), FrameInfo(index, index / fps))
    return (srgb_to_linear(out) - srgb_to_linear(0.5)) / spread_at(0.5, amount)


def correlation(a, b):
    return abs(np.corrcoef(a.ravel(), b.ravel())[0, 1])


def signed_correlation(a, b):
    return np.corrcoef(a.ravel(), b.ravel())[0, 1]


def cell_width(g):
    """The longest run of one value along the first row and down the first column: the cell, in pixels."""
    return max(np.diff(np.flatnonzero(np.diff(line) != 0)).max() for line in (g[0, :, 0], g[:, 0, 0]))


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


@pytest.mark.parametrize("amount", [0.02, 0.05])
def test_the_grain_has_a_mean_of_nothing_and_a_spread_of_the_amount(amount):
    # In linear light at grey 0.5 the spread is the amount times the slope of the sRGB curve there.
    out = make(EFFECT, 256, 192, fps=48.0).apply(grey(), values(amount, 0.001), FrameInfo(0, 0.0))
    added = srgb_to_linear(out) - srgb_to_linear(0.5)
    assert abs(added.mean()) < 0.003 * amount
    assert added.std() == pytest.approx(amount * float(srgb_slope(0.5)), rel=0.03)
    # In sRGB-encoded units the spread is near the amount.
    assert (out - 0.5).std() == pytest.approx(amount, rel=0.05)


@pytest.mark.parametrize("colour", [0.0, 1.0])
@pytest.mark.parametrize("level", [0.0, 0.01, 0.03, 0.1, 0.3, 0.5, 0.8, 0.95, 0.99, 1.0])
def test_the_grain_changes_the_mean_light_of_no_level_by_more_than_a_percent(level, colour):
    # FX-38, fault 5: the grain was added to the sRGB-encoded value and cut off at 0 and 1, so it lifted the shadows
    # (a grey of 0.1 came out with 5.5 times its light at amount 0.3). Mean light, in linear light, within 1 percent
    # of the input's at the top of the amount, and black and white kept.
    frame = np.full((192, 256, 3), level)
    out = make(EFFECT, 256, 192, fps=24.0, seed=4).apply(frame, values(0.3, 0.001, colour=colour), FrameInfo(0, 0.0))
    before, after = srgb_to_linear(frame).mean(), srgb_to_linear(out).mean()
    if level in (0.0, 1.0):
        assert np.allclose(out, frame, rtol=0.0, atol=1e-12)
    else:
        assert after == pytest.approx(before, rel=0.01), (before, after)
        assert out.std() > 0.0
        # Every channel keeps a fifth of its light and of its room to white.
        light = srgb_to_linear(out)
        assert light.min() >= KEEP * srgb_to_linear(level) - 1e-12 and 1.0 - light.max() >= KEEP * (1.0 - srgb_to_linear(level)) - 1e-12


@pytest.mark.parametrize("colour", [0.0, 1.0])
def test_the_grain_keeps_the_mean_light_of_the_photograph_within_a_percent(colour):
    # FX-38, fault 5, with the second model's measure: the photograph's mean luminance rose by 13 percent at amount 0.3.
    photo = np.asarray(Image.open(ROOT / "web/photo.png").convert("RGB")) / 255.0
    height, width = photo.shape[:2]
    out = make(EFFECT, width, height, fps=24.0, seed=2).apply(photo, values(0.3, 0.004, colour=colour), FrameInfo(0, 0.0))
    before, after = (srgb_to_linear(f) @ LUMINANCE for f in (photo, out))
    assert after.mean() == pytest.approx(before.mean(), rel=0.01)
    assert np.abs(out - photo).mean() > 0.02


def test_every_pixel_of_a_cell_has_the_same_grain_and_neighbouring_cells_lean_apart():
    # 256 by 256: the fitted height is 144, so a size of 4 / 144 is a cell of 4 pixels, 64 by 64 cells.
    cell = 4
    size = cell / span(256, 256)
    g = grain(size=size, width=256, height=256)[..., 0]
    blocks = g.reshape(256 // cell, cell, 256 // cell, cell)
    assert (blocks == blocks[:, :1, :, :1]).all(), "a cell holds more than one grain"
    cells = blocks[:, 0, :, 0]
    assert cells.size == 4096
    assert len(np.unique(cells)) > 0.99 * cells.size, "cells share grains"
    # A cell less the mean round it. Two neighbours along a row or down a column share 6 of the 9 draws of their
    # means and each is in the other's mean, which comes to -1/6; two across a diagonal share 4, which comes to
    # -7/36. Cells two or more apart share 3 draws or fewer and no cell, which comes to 1/24 or less.
    assert signed_correlation(cells[:, :-1], cells[:, 1:]) == pytest.approx(-1 / 6, abs=0.03), "along a row"
    assert signed_correlation(cells[:-1], cells[1:]) == pytest.approx(-1 / 6, abs=0.03), "down a column"
    assert signed_correlation(cells[:-1, :-1], cells[1:, 1:]) == pytest.approx(-7 / 36, abs=0.03), "a diagonal"
    assert signed_correlation(cells[:-1, 1:], cells[1:, :-1]) == pytest.approx(-7 / 36, abs=0.03), "the other diagonal"
    for dy in range(5):
        for dx in range(-4, 5):
            if max(abs(dx), dy) < 2 or (dy == 0 and dx < 0):
                continue
            a = cells[: 64 - dy, max(0, -dx) : 64 - max(0, dx)]
            b = cells[dy:, max(0, dx) : 64 - max(0, -dx)]
            assert abs(signed_correlation(a, b)) < 0.1, (dx, dy)


def test_the_grain_field_is_the_formula_worked_in_plain_python():
    for n, seed, k in [(7, 123456789, GREY), (300, 9, BLUE)]:
        field = grain_field(64, 64, n, seed, k)
        assert field.shape == (64, 64)
        # The cells at the edge take the ring of cells at -1 and 64 into their means.
        expected = np.array([[plain_grain(cx, cy, n, seed, k) for cx in range(64)] for cy in range(64)])
        assert np.abs(field - expected).max() < 1e-12, (n, seed, k)


def test_the_grain_has_no_clumps():
    field = grain_field(64, 64, 3, 11, GREY)
    assert field.std() == pytest.approx(1.0, abs=0.03)
    # The spread of the means of the 8 by 8 blocks of cells. Cells drawn each on its own give about 1/8.
    means = field.reshape(8, 8, 8, 8).mean(axis=(1, 3))
    assert means.std() < 0.07, means.std()


@pytest.mark.parametrize("width, height, cell", [(180, 320, 1), (1080, 1920, 3), (640, 360, 2)])
def test_the_cell_is_a_part_of_the_fitted_height(width, height, cell):
    assert cell_width(grain(size=0.005, width=width, height=height)) == cell


def test_a_cell_cut_by_the_frame_edge_still_has_one_grain():
    g = grain(size=5 / span(19, 23), width=23, height=19, amount=0.1)[..., 0]  # cell 5: the last cell is 4 tall and 3 wide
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
    plain = grain(colour=0.0)
    assert np.array_equal(plain[..., 0], plain[..., 1]) and np.array_equal(plain[..., 1], plain[..., 2])
    coloured = grain(colour=1.0)
    for a, b in [(0, 1), (0, 2), (1, 2)]:
        assert correlation(coloured[..., a], coloured[..., b]) < 0.05, (a, b)
    assert coloured.std() == pytest.approx(1.0, rel=0.03)


def test_half_a_colour_mixes_the_grey_with_the_own_grain():
    grey_only, own = grain(colour=0.0), grain(colour=1.0)
    # Away from the few cells held at REACH spreads, where the mix is held after mixing.
    inside = (np.abs(grey_only) < REACH - 1e-6) & (np.abs(own) < REACH - 1e-6)
    assert inside.mean() > 0.99
    assert np.allclose(grain(colour=0.5)[inside], (0.5 * grey_only + 0.5 * own)[inside], rtol=0.0, atol=1e-9)


def test_the_same_seed_gives_the_same_grain_and_another_seed_another():
    assert np.array_equal(grain(seed=3), grain(seed=3))
    assert not np.array_equal(grain(seed=3), grain(seed=4))
    assert correlation(grain(seed=3), grain(seed=4)) < 0.05


def test_the_seed_is_one_whole_number_below_2_to_the_31_from_the_effects_own_stream():
    seeds = {make(EFFECT, 8, 6, seed=s).seed for s in range(20)}
    assert len(seeds) == 20 and all(isinstance(s, int) and 0 <= s < 2**31 for s in seeds)


def test_the_same_size_gives_the_same_spread_at_twice_the_resolution_with_grains_twice_as_wide():
    size = 4 / span(192, 256)  # a cell of 4 pixels at 256 by 192
    small = grain(size=size, width=256, height=192, colour=1.0)
    large = grain(size=size, width=512, height=384, colour=1.0)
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


def test_a_pixel_gets_its_grain_laid_on_its_own_light():
    frame = np.random.default_rng(2).random((30, 40, 3)) * 0.4 + 0.3
    out = make(EFFECT, 40, 30, fps=24.0, seed=5).apply(frame, values(amount=0.05, size=0.1), FrameInfo(0, 0.0))
    flat = make(EFFECT, 40, 30, fps=24.0, seed=5).apply(np.full((30, 40, 3), 0.5), values(amount=0.05, size=0.1), FrameInfo(0, 0.0))
    g = (srgb_to_linear(flat) - srgb_to_linear(0.5)) / spread_at(0.5, 0.05)
    assert np.allclose(out, lay(frame, 0.05, g), atol=1e-12)



@pytest.mark.parametrize("colour", [0.0, 0.5, 1.0])
def test_a_pixels_grain_is_the_formula_worked_in_plain_python(colour):
    width, height, amount = 60, 40, 0.1
    size = 3 / span(height, width)  # cells of 3 pixels
    instance = make(EFFECT, width, height, fps=24.0, seed=9)
    seconds = 7 / 24 + 0.001  # step 7 at rate 24
    out = instance.apply(grey(width, height), values(amount, size, 24.0, colour), FrameInfo(0, seconds))
    for x, y in [(0, 0), (1, 2), (3, 0), (58, 39), (29, 17), (17, 38)]:
        cx, cy = x // 3, y // 3
        own = [plain_grain(cx, cy, 7, instance.seed, k) for k in (4, 8, 12)]
        a = spread_at(0.5, amount)
        light = float(srgb_to_linear(0.5))
        grains = [(1 - colour) * plain_grain(cx, cy, 7, instance.seed, 0) + colour * o for o in own]
        expected = [float(linear_to_srgb(light + a * min(max(g, -REACH), REACH))) for g in grains]
        assert out[y, x] == pytest.approx(expected, abs=1e-12), (x, y)


def test_a_grain_is_the_size_rounded_to_the_nearest_pixel():
    # 256 by 192, whose fitted height is 144: 2.4 pixels is a cell of 2 and 2.6 pixels is a cell of 3.
    for pixels, cell in [(2.4, 2), (2.6, 3)]:
        g = grain(size=pixels / span(192, 256))[..., 0]
        run = np.diff(np.flatnonzero(np.diff(g[0]) != 0))
        assert run.max() == cell, (pixels, cell)


@pytest.mark.parametrize("fps", [24.0, 25.0, 30.0, 50.0, 60.0, 30000 / 1001, 24000 / 1001])
def test_every_frame_gets_its_own_step_when_the_rate_is_the_frame_rate(fps):
    # Without the allowance in time_step, frame 123 at 30 frames a second lands on step 122 and the grain
    # stands still for a frame.
    from sensorium.effects.visual_noise import time_step

    assert [time_step(i / fps, fps) for i in range(3000)] == list(range(3000))
    assert [time_step(i / fps, fps / 2) for i in range(3000)] == [i // 2 for i in range(3000)]



def effect_seed(stream):
    """The seed the effect draws from a stream made from `stream`, as `Context` hands it one."""
    return int(np.random.default_rng(stream).integers(0, 2**31))


def straight_blocks(width, height, fps, colour, greys, seed, amount=0.3, size=0.005, seconds=3):
    """The luminance of each block of `sensorium.flash`'s grid, frame by frame, for flat greys through the grain,
    worked out from the cells and not the pixels. On a flat grey a pixel's value depends only on its cell, so a
    cell's light, rounded to 8 bits as `render` rounds and looked up in `flash`'s tables, is weighted by the pixels
    it covers in each block, as `block_luminance` weights pixels. `greys` are sRGB-encoded and `seed` is the
    effect's own. One series of frames by rows by columns for each grey."""
    cell = max(1, round(size * span(height, width)))
    rows, columns = -(-height // cell), -(-width // cell)
    down = flash._overlaps(height, flash.GRID[0]) @ (np.arange(height)[:, None] // cell == np.arange(rows)[None, :])
    across = flash._overlaps(width, flash.GRID[1]) @ (np.arange(width)[:, None] // cell == np.arange(columns)[None, :])
    series = {g: [] for g in greys}
    for index in range(int(round(fps * seconds))):
        n = time_step(index / fps, fps)
        if colour == 0.0:  # the three channels are equal: one lookup in the three tables' sum
            fields, tables = [grain_field(columns, rows, n, seed, GREY)], [flash._TABLES.sum(axis=0)]
        else:
            fields, tables = [grain_field(columns, rows, n, seed, k) for k in (RED, GREEN, BLUE)], flash._TABLES
        for g in greys:
            level = np.full(1, g)
            light = sum(t[np.rint(lay(level, amount, f) * 255.0).astype(np.uint8)] for f, t in zip(fields, tables))
            series[g].append(down @ light @ across.T / (height * width))
    return {g: np.array(blocks) for g, blocks in series.items()}


def grain_profile(fps, colour, amount=0.3, size=0.005):
    params = {"amount": [[0, 0], [1, amount]], "size": [[0, size]], "rate": [[0, fps]], "colour": [[0, colour]]}
    effect = {"effect": "visual-noise", "standing": "guessed", "source": "The test.", "params": params}
    return parse_profile({"format": 1, "name": "grain", "class": "test", "about": "The test.", "effects": [effect]})


def test_the_count_straight_from_the_grain_is_the_count_of_the_render():
    width, height, fps, grey = 320, 180, 24, 242  # 242 is sRGB-encoded 0.95 in 8 bits
    # The render gives the first effect of a profile the stream of its seed, its place and its name.
    seed = effect_seed(np.random.SeedSequence([0, 0, zlib.crc32(b"visual-noise")]))
    straight = straight_blocks(width, height, fps, 0.0, [grey / 255], seed)[grey / 255]
    frames = [np.full((height, width, 3), grey, np.uint8)] * (fps * 3)
    rendered = np.array([flash.block_luminance(f) for f in render(frames, grain_profile(fps, 0.0), 1.0, seed=0, fps=fps)])
    assert np.abs(straight - rendered).max() < 1e-12
    assert flash.count(straight, fps=fps).worst_block == flash.count(rendered, fps=fps).worst_block


@pytest.mark.parametrize("width, height", [(320, 180), (535, 301), (180, 320)])  # 535 by 301: about 70 cells a block
@pytest.mark.parametrize("colour, fps, seeds", [(0.0, 24, range(4)), (0.0, 60, range(4)), (1.0, 60, range(2))])
def test_at_the_top_of_its_ranges_no_block_of_a_flat_grey_flashes_more_than_two_and_a_half_times_a_second(
    width, height, colour, fps, seeds
):
    # The worst one-second window of any block, counted as `sensorium.flash` counts a clip, with `rate` the frame
    # rate. Grain whose cells were drawn each on its own made up to 5.5 a second at 24 frames a second.
    for s in seeds:
        for g, blocks in straight_blocks(width, height, fps, colour, (0.1, 0.5, 0.8, 0.95), effect_seed(s)).items():
            worst = flash.count(blocks, fps=fps).worst_block
            assert worst <= 2.5, (s, g, worst)


@pytest.mark.parametrize("fps", [24, 60])
@pytest.mark.parametrize("colour", [0.0, 1.0])
def test_at_the_top_of_its_ranges_no_block_of_the_photograph_flashes_more_than_twice_a_second(fps, colour):
    photo = np.asarray(Image.open(ROOT / "docs/images/source.png").convert("RGB"))
    assert photo.shape == (360, 640, 3)
    frames = render([photo] * (fps * 3), grain_profile(fps, colour), 1.0, seed=0, fps=fps)
    worst = flash.measure(frames, fps).worst_block
    assert worst <= 2.0, worst
