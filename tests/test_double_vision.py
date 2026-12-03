"""Double vision: the numbers behind its one-line summary."""

import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect

EFFECT = get_effect("double-vision")


def doubled(frame, separation, angle=0.0, balance=0.5):
    height, width = frame.shape[:2]
    values = {"separation": separation, "angle": angle, "balance": balance}
    return make(EFFECT, width, height).apply(frame, values, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def one_pixel(height=200, width=400, x=200, y=100):
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame, x, y


def spots(out, x0, y0, angle):
    """The light and the centre of each of the two spots in a render of one white pixel at (x0, y0). The spot on
    the side the angle points to comes first. The two are told apart by which side of the pixel they lie on."""
    light = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    along = (xs - x0) * math.cos(math.radians(angle)) + (ys - y0) * math.sin(math.radians(angle))
    found = []
    for side in (along > 0, along < 0):
        weight = np.where(side, light, 0.0)
        total = weight.sum()
        found.append((total, np.array([(weight * xs).sum() / total, (weight * ys).sum() / total])))
    return found


def test_a_flat_grey_frame_comes_back_unchanged_at_any_setting():
    for grey in (0.0, 0.2, 0.5, 1.0):
        frame = np.full((60, 80, 3), grey)
        for separation in (0.001, 0.02, 0.06, 0.15):
            for angle in (-90.0, -30.0, 0.0, 45.0, 90.0):
                for balance in (0.0, 0.3, 0.5):
                    out = doubled(frame, separation, angle, balance)
                    assert np.allclose(out, frame, atol=1e-9, rtol=0), (grey, separation, angle, balance)


def test_a_separation_of_zero_gives_the_frame_itself():
    frame = floats(synth.scene())
    assert doubled(frame, 0.0, 30.0, 0.3) is frame


def test_it_does_not_flash():
    assert EFFECT.flicker is False


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0, -30.0])
def test_a_white_pixel_on_black_becomes_two_spots_the_set_distance_apart(angle):
    # A frame wider than it is tall, so that a distance set from the width instead of the height would show.
    frame, x0, y0 = one_pixel()
    separation = 0.1
    out = doubled(frame, separation, angle)
    (_, first), (_, second) = spots(out, x0, y0, angle)
    wanted = separation * frame.shape[0]
    assert abs(np.linalg.norm(first - second) - wanted) <= 0.05, (np.linalg.norm(first - second), wanted)
    direction = np.array([math.cos(math.radians(angle)), math.sin(math.radians(angle))])
    # The line joining them runs along the angle: nothing across it.
    across = (first - second)[0] * direction[1] - (first - second)[1] * direction[0]
    assert abs(across) <= 0.05
    assert np.dot(first - second, direction) > 0, "the first copy lies on the side the angle points to"


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
@pytest.mark.parametrize("balance", [0.5, 0.3])
def test_the_two_spots_carry_their_shares_of_the_light(angle, balance):
    frame, x0, y0 = one_pixel()
    (light_first, _), (light_second, _) = spots(doubled(frame, 0.1, angle, balance), x0, y0, angle)
    assert abs(light_first - (1 - balance)) < 1e-9, light_first
    assert abs(light_second - balance) < 1e-9, light_second


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
@pytest.mark.parametrize("balance", [0.5, 0.3])
def test_the_middle_between_the_spots_is_where_the_pixel_was(angle, balance):
    frame, x0, y0 = one_pixel()
    (_, first), (_, second) = spots(doubled(frame, 0.1, angle, balance), x0, y0, angle)
    assert np.linalg.norm((first + second) / 2 - np.array([x0, y0])) <= 0.05


def test_a_shift_of_half_a_pixel_spreads_the_spot_and_is_not_rounded():
    frame, x0, y0 = one_pixel(height=100, width=200, x=100, y=50)
    out = doubled(frame, 0.5 / 100)  # copies half a pixel apart
    light = srgb_to_linear(out)[..., 1]
    lit = np.argwhere(light > 1e-6)
    assert len(lit) == 3, lit
    assert light.max() < 0.99, "a rounded shift would leave all the light on the original pixel"
    # Each copy is a quarter of a pixel from the original and carries half the light, shared between the
    # original pixel and its neighbour 3 to 1. The pixel takes 0.375 from each copy and a neighbour 0.125.
    assert np.allclose(sorted(light[tuple(lit.T)]), [0.125, 0.125, 0.75], atol=1e-9), sorted(light[tuple(lit.T)])


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
@pytest.mark.parametrize("balance", [0.5, 0.2])
def test_it_keeps_the_light_when_the_border_is_one_colour(angle, balance):
    rng = np.random.default_rng(3)
    frame = np.empty((100, 140, 3))
    frame[:] = [0.9, 0.3, 0.1]
    frame[30:70, 40:100] = rng.random((40, 60, 3))
    for separation in (0.02, 0.06, 0.1):
        out = doubled(frame, separation, angle, balance)
        before = srgb_to_linear(frame).mean(axis=(0, 1))
        after = srgb_to_linear(out).mean(axis=(0, 1))
        assert np.allclose(after, before, atol=1e-6, rtol=0), (separation, before, after)
        assert not np.allclose(out, frame, atol=1e-3), "the frame was not doubled at all"


def test_the_same_separation_looks_the_same_at_two_sizes():
    small = floats(synth.scene())  # 192 high
    large = floats(synth.scene(512, 384))
    for separation in (0.03, 0.06):
        a = doubled(small, separation)
        b = doubled(large, separation).reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
        levels = np.abs(a - b).mean() * 255
        assert levels < 2, (separation, levels)
    # Without the fraction of the height the two would differ: the same number of pixels at both sizes.
    wrong = doubled(large, 0.06 * 192 / 384).reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
    assert np.abs(doubled(small, 0.06) - wrong).mean() * 255 > 2


def test_a_bright_line_at_the_edge_is_not_smeared_into_a_band():
    # A video model looking at a real frame saw a streaked band down each side: a copy shifted past the edge
    # was filled by repeating the edge pixel. Dropped where it reads beyond the frame (FX-38; until then filled
    # from a mirror of the picture), a white line at the very edge stays a line.
    frame = np.zeros((60, 120, 3))
    frame[:, 0] = 1.0
    frame[:, -1] = 1.0  # one line at each side, because each copy is shifted past a different edge
    out = make(EFFECT, 120, 60).apply(frame, {"separation": 0.4, "angle": 0.0, "balance": 0.5}, INFO)
    half = int(0.5 * 0.4 * 60)  # 12 pixels each way
    assert out[:, 2:half - 1].max() < 1e-9, "the band between the left edge and the shifted line is not black"
    assert out[:, -half + 1:-2].max() < 1e-9, "the band between the right edge and the shifted line is not black"
    assert out[:, half].max() > 0.3 and out[:, -1 - half].max() > 0.3, "the shifted copies of the lines are where they should be"
