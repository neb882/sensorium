"""Nystagmus: the numbers behind its one-line summary.

The beat and the place are checked against sums in exact fractions, the path of one white pixel against the
waveform, and the flashing against a count of the kind `tools/flash_count.py` makes.

Most checks use frames of 16 by 9 or wider, where the length the travel is a part of (`span`, the fitted height) is
the frame's own height, as the order's numbers were written. The flash checks use `MAX_SPEED`.
"""

import functools
import math
from fractions import Fraction

import numpy as np
import pytest

from conftest import INFO, ROOT, make
from sensorium import synth
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import Context, FrameInfo, get_effect
from sensorium.effects.nystagmus import (
    ALLOWANCE,
    MAX_RATE,
    MAX_SPEED,
    MIN_RATE,
    PICTURE_HEIGHT_DEGREES,
    beat,
    place,
    reads,
    span,
)
from sensorium.profile import load_profile
from sensorium.render import render

EFFECT = get_effect("nystagmus")
# Each frame rate as the float the renderer is given and as the exact fraction it stands for.
FPS = [(24.0, Fraction(24)), (25.0, Fraction(25)), (30.0, Fraction(30)), (50.0, Fraction(50)), (60.0, Fraction(60)),
       (30000 / 1001, Fraction(30000, 1001)), (24000 / 1001, Fraction(24000, 1001))]


def values(speed=0.03, rate=1.0, direction=0.0, exposure=0.05, unevenness=0.0):
    return {"speed": speed, "rate": rate, "direction": direction, "exposure": exposure, "unevenness": unevenness}


def slid(frame, seconds=0.0, seed=0, fps=24.0, **kw):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height, fps=fps, seed=seed).apply(frame, values(**kw), FrameInfo(0, seconds))


def floats(picture):
    return picture.astype(np.float64) / 255.0


def one_pixel(height=200, width=400, x=200, y=100):
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame, x, y


def light(picture):
    return srgb_to_linear(picture)[..., 1]


def centre(picture):
    """The centre of the light of a picture, in pixels (x, y), and the light's sum."""
    weight = light(picture)
    ys, xs = np.mgrid[0 : picture.shape[0], 0 : picture.shape[1]]
    total = weight.sum()
    return np.array([(weight * xs).sum() / total, (weight * ys).sum() / total]), total


def plain_hash(cx, cy, n, seed, k):
    """The hash again in plain Python whole numbers, cut to 32 bits by hand (as tests/test_visual_noise.py does)."""
    m = 0xFFFFFFFF
    x = ((cx * 0x9E3779B1) & m) ^ ((cy * 0x85EBCA77) & m) ^ ((n * 0xC2B2AE3D) & m) ^ ((seed * 0x27D4EB2F) & m) ^ ((k * 0x165667B1) & m)
    x ^= x >> 16
    x = (x * 0x7FEB352D) & m
    x ^= x >> 15
    x = (x * 0x846CA68B) & m
    return x ^ (x >> 16)


def test_it_is_named_marked_and_ranged_as_the_order_says():
    assert EFFECT.name == "nystagmus"
    assert EFFECT.index_entry is False
    assert EFFECT.built_to.strip()
    assert EFFECT.flicker is False
    assert [p.name for p in EFFECT.params] == ["speed", "rate", "direction", "exposure", "unevenness"]
    assert [p.name for p in EFFECT.params if p.strength] == ["speed"]
    assert [p.name for p in EFFECT.params if p.steady] == ["rate"]
    ranges = {p.name: (p.low, p.high, p.default) for p in EFFECT.params}
    assert ranges == {
        "speed": (0.0, MAX_SPEED, 0.0),
        "rate": (MIN_RATE, MAX_RATE, 1.0),
        "direction": (-180.0, 180.0, 0.0),
        "exposure": (0.0, 0.2, 0.05),
        "unevenness": (0.0, 0.5, 0.0),
    }
    assert (MAX_SPEED, MIN_RATE, MAX_RATE, PICTURE_HEIGHT_DEGREES, ALLOWANCE) == (0.03, 0.5, 2.0, 30.0, 1e-6)
    assert abs(MAX_SPEED * PICTURE_HEIGHT_DEGREES - 0.9) < 1e-9
    speed = EFFECT.params[0].does
    assert "fitted height" in speed and "0.9 degrees" in speed, "the parameter's text says what the travel is a part of"


def test_the_travel_is_a_part_of_the_fitted_height():
    # The height of the largest 16 by 9 frame that fits inside the picture.
    assert span(360, 640) == 360.0 and span(1080, 1920) == 1080.0, "a 16 by 9 frame: its own height"
    assert span(274, 640) == 274.0, "wider than 16 by 9: its own height"
    assert span(480, 640) == 360.0 and span(640, 640) == 360.0 and span(1138, 640) == 360.0, "narrower: nine sixteenths of the width"
    assert span(400, 200) == 112.5
    # A white dot on a frame taller than it is wide (400 by 200) and on one of 4 by 3 (300 by 400): at 0.3 seconds
    # and rate 1 it has moved 0.03 * 0.3 of the fitted height, whichever way it slides. The fitted heights are
    # 112.5 and 225, the shorter sides 200 and 300, the heights 400 and 300.
    for height, width, fitted in ((400, 200, 112.5), (300, 400, 225.0)):
        for direction in (0.0, 90.0):
            frame, x0, y0 = one_pixel(height=height, width=width, x=width // 2, y=height // 2)
            found, total = centre(slid(frame, 0.3, direction=direction))
            moved = np.linalg.norm(found - np.array([x0, y0]))
            assert abs(moved - 0.03 * 0.3 * fitted) < 1e-6, (height, width, direction, moved)
            assert abs(total - 1.0) < 1e-9
    # And the blur. On a square frame of 1000 the fitted height is 562.5: with an exposure of 0.2 the blur is
    # 0.03 * 0.2 * 562.5 = 3.375 pixels long, 5 reads over rows 498 to 502. Against the side of 1000 it would be 6
    # pixels and 7 rows.
    frame, x0, y0 = one_pixel(height=1000, width=1000, x=20, y=500)
    lit = np.flatnonzero(light(slid(frame, 0.0, direction=90.0, exposure=0.2)).max(axis=1) > 1e-12)
    assert list(lit) == [498, 499, 500, 501, 502], lit


def test_a_speed_of_zero_gives_the_frame_itself_whatever_the_rest_and_the_time():
    frame = floats(synth.scene())
    top = values(speed=0.0, rate=MAX_RATE, direction=180.0, exposure=0.2, unevenness=0.5)
    for seconds in (0.0, 0.37):
        out = make(EFFECT, 256, 192).apply(frame, top, FrameInfo(0, seconds))
        assert out is frame


@pytest.mark.parametrize("fps,exact_fps", FPS)
def test_the_beat_is_the_exact_sum_and_a_frame_that_starts_a_beat_is_at_its_start(fps, exact_fps):
    starts = 0
    for rate in (0.5, 1.0, 1.2, 1.5, 2.0):
        exact_rate = Fraction(str(rate))
        for index in range(3000):
            s = Fraction(index) / exact_fps * exact_rate + Fraction(1, 2)
            n, u = beat(index / fps, rate)
            assert n == math.floor(s), (fps, rate, index)
            assert abs(u - float(s - math.floor(s))) <= 1e-9, (fps, rate, index, u)
            if s == math.floor(s):
                starts += 1
                assert u == 0.0, (fps, rate, index, u)
    if exact_fps.denominator == 1:
        assert starts > 0, "no frame of the whole-number rates landed on a beat's start, so the exact case was not tried"


@pytest.mark.parametrize("fps", [24.0, 30000 / 1001, 60.0])
@pytest.mark.parametrize("rate,speed", [(1.0, 0.03), (2.0, 0.03), (0.5, 0.03), (1.3, 0.017)])
@pytest.mark.parametrize("direction", [0.0, 90.0, 30.0, -150.0])
def test_the_centre_of_a_dots_light_follows_the_waveform_along_the_direction(fps, rate, speed, direction):
    frame, x0, y0 = one_pixel()
    effect = make(EFFECT, 400, 200, fps=fps)
    along = np.array([math.cos(math.radians(direction)), math.sin(math.radians(direction))])
    for index in range(0, int(2.5 * fps), 3):
        seconds = index / fps
        out = effect.apply(frame, values(speed=speed, rate=rate, direction=direction, exposure=0.05), FrameInfo(index, seconds))
        found, total = centre(out)
        _, u = beat(seconds, rate)
        wanted = speed / rate * (u - 0.5) * 200
        moved = found - np.array([x0, y0])
        assert abs(np.dot(moved, along) - wanted) <= 0.05, (index, np.dot(moved, along), wanted)
        assert abs(moved[0] * along[1] - moved[1] * along[0]) <= 0.05, (index, "off the line")
        assert abs(total - 1.0) < 1e-9, (index, total)


def test_the_snap_returns_to_the_start_of_the_next_slow_phase():
    just_before, _ = place(0.499, 0.03, 1.0, 0.0, 0)
    assert abs(just_before - 0.01497) < 1e-9, just_before
    for seconds in (0.5, 1.5, 2.5):
        assert place(seconds, 0.03, 1.0, 0.0, 0)[0] == -0.015, seconds
    for index in range(180):
        where = place(index / 60.0, 0.03, 1.0, 0.0, 0)[0]
        assert -0.015 <= where < 0.015, (index, where)
    frame, x0, y0 = one_pixel()
    found, _ = centre(slid(frame, 0.5, rate=1.0))
    assert abs((found[0] - x0) - (-3.0)) < 1e-6 and abs(found[1] - y0) < 1e-6, found - np.array([x0, y0])


def test_a_still_picture_stands_in_its_own_place_and_the_frame_rate_changes_nothing():
    frame = floats(synth.scene())
    out = slid(frame, 0.0, exposure=0.0)
    assert np.abs(out - frame).max() <= 1e-12
    # A still picture has no frame rate: the effect then makes the same pixels as at 24.
    made = lambda fps: make(EFFECT, 256, 192, fps=fps, seed=3).apply(frame, values(exposure=0.1), FrameInfo(0, 0.0))
    assert np.array_equal(made(None), made(24.0))
    assert not np.array_equal(made(None), frame), "with exposure above 0 the still picture has a blur"


def test_the_blur_is_one_read_a_pixel_and_always_odd():
    assert [reads(length) for length in (0, 0.5, 2, 2.1, 6.000000000000001, 6.1)] == [1, 3, 3, 5, 7, 9]
    for length in np.linspace(0, 30, 301):
        assert reads(length) % 2 == 1 and reads(length) >= 1
        count = reads(length)
        assert count == 1 or length / (count - 1) <= 1.0 + 1e-9, "the reads are more than a pixel apart"


@pytest.mark.parametrize("speed,lit", [(0.03, 7), (0.02, 5), (0.01, 3)])
def test_the_blur_lights_one_pixel_a_read_with_an_equal_share_of_the_light(speed, lit):
    # 1000 high and 1780 wide, a little wider than 16 by 9, so that the fitted height is the 1000 of the order.
    frame, x0, y0 = one_pixel(height=1000, width=1780, x=20, y=500)
    out = slid(frame, 0.0, speed=speed, direction=90.0, exposure=0.2)
    weight = light(out)
    rows = np.flatnonzero(weight.max(axis=1) > 1e-12)
    assert list(rows) == list(range(500 - lit // 2, 500 + lit // 2 + 1)), rows
    assert np.abs(weight[rows, x0] - 1.0 / lit).max() < 1e-9, weight[rows, x0]
    assert abs(weight.sum() - 1.0) < 1e-9


def test_uneven_beats_start_where_the_hash_says_and_stay_between_half_and_all():
    frame, x0, y0 = one_pixel()
    effect = make(EFFECT, 400, 200, fps=24.0)
    effect.seed = 77
    for n in range(1, 11):
        seconds = n - 0.5  # the start of beat n at rate 1
        out = effect.apply(frame, values(speed=0.03, rate=1.0, exposure=0.0, unevenness=0.5), FrameInfo(0, seconds))
        found, _ = centre(out)
        wanted = -0.5 * 0.03 / 1.0 * (1 - 0.5 * plain_hash(0, 0, n, 77, 0) / 2**32) * 200
        assert abs((found[0] - x0) - wanted) <= 1e-6, (n, found[0] - x0, wanted)
    shares = np.array([place(n - 0.5, 1.0, 1.0, 0.5, 77)[1] for n in range(1, 2001)])
    assert 0.5 <= shares.min() and shares.max() <= 1.0
    assert abs(shares.mean() - 0.75) <= 0.02, shares.mean()


def test_another_seed_gives_other_beats_and_with_no_unevenness_the_seed_changes_nothing():
    frame = floats(synth.scene())
    uneven = lambda seed: slid(frame, 0.5, seed=seed, unevenness=0.5)
    assert not np.array_equal(uneven(1), uneven(2))
    even = lambda seed: slid(frame, 0.5, seed=seed, unevenness=0.0)
    assert np.array_equal(even(1), even(2))


def test_a_disc_moves_by_the_same_part_of_the_height_at_two_sizes():
    def disc_at(height, width, seconds):
        ys, xs = np.mgrid[0:height, 0:width]
        inside = (xs - (width - 1) / 2) ** 2 + (ys - (height - 1) / 2) ** 2 <= (0.1 * height) ** 2
        frame = np.where(inside, 0.9, 0.1)[..., None].repeat(3, -1)
        out = slid(frame, seconds, rate=1.0)
        ground = srgb_to_linear(np.array(0.1))
        weight = (light(out) - ground)
        total = weight.sum()
        return np.array([(weight * xs).sum() / total, (weight * ys).sum() / total]) - np.array([(width - 1) / 2, (height - 1) / 2])

    for seconds in (0.3, 0.74):
        small, large = disc_at(180, 320, seconds), disc_at(360, 640, seconds)
        assert np.abs(small - large / 2).max() <= 0.1, (seconds, small, large)
    assert abs(disc_at(180, 320, 0.3)[0] - 1.62) < 0.01


@pytest.mark.parametrize("grey", [0.0, 0.3, 1.0])
def test_a_flat_frame_stays_flat_at_every_corner_of_the_ranges(grey):
    frame = np.full((60, 80, 3), grey)
    for speed in (0.001, MAX_SPEED):
        for rate in (MIN_RATE, MAX_RATE):
            for direction in (-180.0, -45.0, 0.0, 90.0, 180.0):
                for exposure in (0.0, 0.2):
                    for unevenness in (0.0, 0.5):
                        for seconds in (0.0, 0.37, 0.999):
                            out = slid(frame, seconds, speed=speed, rate=rate, direction=direction, exposure=exposure, unevenness=unevenness)
                            assert np.allclose(out, frame, atol=1e-9, rtol=0), (speed, rate, direction, exposure, unevenness, seconds)


@pytest.mark.parametrize("direction", [0.0, 90.0, 30.0])
def test_it_keeps_the_light_when_the_border_is_one_colour(direction):
    rng = np.random.default_rng(3)
    frame = np.empty((100, 140, 3))
    frame[:] = [0.9, 0.3, 0.1]
    frame[30:70, 40:100] = rng.random((40, 60, 3))
    for seconds in (0.0, 0.3, 0.74):
        out = slid(frame, seconds, direction=direction, exposure=0.2)
        before = srgb_to_linear(frame).mean(axis=(0, 1))
        after = srgb_to_linear(out).mean(axis=(0, 1))
        assert np.allclose(after, before, atol=1e-6, rtol=0), (seconds, before, after)
    assert not np.allclose(slid(frame, 0.3, direction=direction), frame, atol=1e-3), "the frame was not moved at all"


def test_the_strip_that_slides_in_at_the_edge_is_the_picture_mirrored():
    # 400 high and 720 wide, a little wider than 16 by 9: the travel is a part of the 400. The picture stands
    # 11.988 pixels right just before the snap and 12 pixels left at it.
    frame = np.zeros((400, 720, 3))
    frame[:, 0] = 1.0
    frame[:, -1] = 1.0
    just_before = light(slid(frame, 0.999, rate=0.5, exposure=0.0))
    assert list(np.flatnonzero(just_before.max(axis=0) > 1e-9)) == [11, 12]
    at_the_snap = light(slid(frame, 1.0, rate=0.5, exposure=0.0))
    assert list(np.flatnonzero(at_the_snap.max(axis=0) > 1e-9)) == [707]


# --- flashing ------------------------------------------------------------------------------------------------


def swings(series, threshold=0.1):
    """Which frames of one block's luminance end a swing, as tools/flash_count.py marks them."""
    out = np.zeros(len(series), bool)
    high = low = series[0]
    direction = 0
    pivot = 0.0
    for i, v in enumerate(series):
        if direction == 0:
            high, low = max(high, v), min(low, v)
            if v - low >= threshold and low < 0.8:
                direction, pivot, out[i] = 1, v, True
            elif high - v >= threshold and v < 0.8:
                direction, pivot, out[i] = -1, v, True
        elif direction == 1:
            if v > pivot:
                pivot = v
            elif pivot - v >= threshold and v < 0.8:
                direction, pivot, out[i] = -1, v, True
        else:
            if v < pivot:
                pivot = v
            elif v - pivot >= threshold and pivot < 0.8:
                direction, pivot, out[i] = 1, v, True
    return out


# The seven shapes the count was made on, as width by height.
SHAPES = {"16 by 9": (16, 9), "4 by 3": (4, 3), "1 by 1": (1, 1), "4 by 5": (4, 5), "9 by 16": (9, 16), "9 by 21": (9, 21), "21 by 9": (21, 9)}
SIDEWAYS, DOWN = 0.0, 90.0


def frames_of(shape, direction):
    """The full frame of a shape as (height, width), and the stand-in the count is made on.

    The count's grid is 32 by 18 blocks whatever the frame's shape. A sideways slide is counted on a frame 640 wide,
    where a block is 20 pixels wide, and a slide down on a frame 360 high, where a block is 20 pixels tall. The
    stripes lie across the travel, so every line of the picture along the travel is the same, and the stand-in
    keeps the full length along the travel and one row or column a block across it: 18 by 640, or 360 by 32.
    `test_a_stand_in_frame_gives_the_lines_of_the_full_frame` holds the two to the same pixels."""
    w, h = SHAPES[shape]
    if direction == SIDEWAYS:
        full = (round(640 * h / w), 640)
        return full, (18, 640)
    full = (360, round(360 * w / h))
    return full, (360, 32)


def striped(size, direction, tall, shift):
    """Black and white stripes `tall` pixels wide lying across the travel, moved along it by `shift`."""
    ys, xs = np.mgrid[0 : size[0], 0 : size[1]]
    along = xs if direction == SIDEWAYS else ys
    return np.repeat((((along + shift) // tall) % 2).astype(np.float64)[..., None], 3, -1)


def stand_in_speed(full, small, speed):
    """The speed that moves the stand-in by as many pixels a second as `speed` moves the full frame: the travel
    is `speed * span(frame)` pixels a second on each."""
    return speed * span(*full) / span(*small)


@functools.lru_cache(maxsize=None)
def counted(small, direction, pixels_a_second, rate, fps, seconds, tall, shift):
    """The most flashes any block of the 32 by 18 grid makes in any run of round(fps) frames, on a stand-in frame
    whose picture travels `pixels_a_second` at the top of a beat. Shapes that give the same stand-in and the same
    travel are counted once."""
    picture = striped(small, direction, tall, shift)
    effect = make(EFFECT, small[1], small[0], fps=fps)
    speed = pixels_a_second / span(*small)
    blocks = []
    for index in range(int(round(fps * seconds))):
        out = effect.apply(picture, values(speed=speed, rate=rate, direction=direction, exposure=0.0), FrameInfo(index, index / fps))
        blocks.append((srgb_to_linear(out) @ LUMINANCE).reshape(18, small[0] // 18, 32, small[1] // 32).mean(axis=(1, 3)))
    series = np.stack(blocks).reshape(len(blocks), -1)
    window = int(round(fps))
    worst = 0.0
    for block in {series[:, b].tobytes(): b for b in range(series.shape[1])}.values():
        marks = np.concatenate([[0], np.cumsum(swings(series[:, block]))])
        worst = max(worst, ((marks[window:] - marks[:-window]) / 2).max())
    return worst


def worst_flashes(shape, direction, speed, rate, fps, tall, shift, seconds=4):
    """The most flashes in a second in any block for a frame of this shape, with the effect's own `span` saying how
    far the picture of that shape travels."""
    full, small = frames_of(shape, direction)
    pixels_a_second = round(stand_in_speed(full, small, speed) * span(*small), 9)
    return counted(small, direction, pixels_a_second, rate, fps, seconds, tall, shift)


def test_the_flash_counter_counts_a_known_flash():
    assert list(swings(np.array([0.2, 0.2, 0.5, 0.5, 0.2, 0.2, 0.5]))) == [False, False, True, False, True, False, True]
    # A block that swings up and down once a second at 24 frames a second, over 4 seconds.
    series = np.array([(0.9 if (i // 12) % 2 == 0 else 0.1) for i in range(96)])
    counted = np.concatenate([[0], np.cumsum(swings(series))])
    assert ((counted[24:] - counted[:-24]) / 2).max() == 1.0


@pytest.mark.parametrize("shape,direction,full,small", [("9 by 16", SIDEWAYS, (114, 64), (18, 64)), ("9 by 16", DOWN, (64, 36), (64, 32)), ("16 by 9", DOWN, (36, 64), (36, 32)), ("21 by 9", SIDEWAYS, (27, 64), (18, 64))])
def test_a_stand_in_frame_gives_the_lines_of_the_full_frame(shape, direction, full, small):
    # The flash checks below are made on stand-in frames. Here the full frame of a shape, small enough to render,
    # and its stand-in go through the effect at the same seconds, and every line along the travel is the same.
    for seconds in (0.0, 0.21, 0.5, 0.77, 1.3):
        outs = []
        for size, speed in ((full, MAX_SPEED), (small, stand_in_speed(full, small, MAX_SPEED))):
            effect = make(EFFECT, size[1], size[0], fps=24.0, seed=4)
            use = values(speed=speed, rate=2.0, direction=direction, exposure=0.1, unevenness=0.5)
            outs.append(effect.apply(striped(size, direction, 3, 1), use, FrameInfo(0, seconds)))
        whole, part = outs
        if direction == SIDEWAYS:
            assert np.abs(whole - whole[:1]).max() < 1e-12 and np.abs(whole[0] - part[0]).max() < 1e-9, seconds
        else:
            assert np.abs(whole - whole[:, :1]).max() < 1e-12 and np.abs(whole[:, 0] - part[:, 0]).max() < 1e-9, seconds
    assert not np.allclose(outs[0], striped(full, direction, 3, 1), atol=1e-3), "the stripes were not moved at all"


@pytest.mark.parametrize("shape", SHAPES)
@pytest.mark.parametrize("direction", [SIDEWAYS, DOWN], ids=["sideways", "down"])
def test_no_block_makes_more_than_two_and_a_half_flashes_a_second_on_any_of_seven_shapes(shape, direction):
    # At the top of the ranges: the fastest slide, at the slowest, a middle and the fastest rate. Stripes 3 and 4
    # pixels wide where a block is 20 were the worst of the sweeps (docs/reports/FX-12.md, "Round 3"). The limit
    # is more than three; 2.5 is what the rule gives on a frame of 16 by 9, and no shape may give more.
    for tall in (3, 4):
        for shift in (0, tall // 2):
            for rate in (MIN_RATE, 1.0, MAX_RATE):
                worst = worst_flashes(shape, direction, MAX_SPEED, rate, 24.0, tall, shift)
                assert worst <= 2.5, (shape, direction, tall, shift, rate, worst)


@pytest.mark.parametrize("shape", SHAPES)
def test_nothing_is_over_three_flashes_a_second_at_a_second_frame_rate(shape):
    # The plain statement of the limit, on every shape, both ways, at 30000/1001 frames a second.
    for direction in (SIDEWAYS, DOWN):
        for shift in (0, 1):
            for rate in (MIN_RATE, 1.0, MAX_RATE):
                assert worst_flashes(shape, direction, MAX_SPEED, rate, 30000 / 1001, 3, shift) <= 3.0, (shape, direction, shift, rate)


def test_a_speed_past_the_cap_does_pass_three_flashes_a_second_so_the_cap_is_what_holds_it():
    # Measured: 4.5 at a speed of 0.05 on a frame of 16 by 9, rate 2, stripes 3 pixels tall, 30000/1001 frames a
    # second. If this file's counter could not see such a slide, the tests above would prove nothing.
    worst = max(worst_flashes("16 by 9", DOWN, 0.05, 2.0, 30000 / 1001, 3, shift) for shift in (0, 1))
    assert worst > 3.0, worst


# --- through the profile -------------------------------------------------------------------------------------


def test_the_test_profile_gives_the_clip_back_at_intensity_0_and_moves_it_at_1_with_no_opt_in():
    profile = load_profile(ROOT / "tests/profiles/nystagmus.json")
    clip = synth.disc()
    off = list(render(clip, profile, 0.0, fps=24))
    assert all(np.array_equal(a, b) for a, b in zip(off, clip))
    on = list(render(clip, profile, 1.0, fps=24))  # no allow_flicker: the effect does not set the flag
    assert any(not np.array_equal(a, b) for a, b in zip(on, clip))
