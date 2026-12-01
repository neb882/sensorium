"""Visual acuity suppression: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect

EFFECT = get_effect("visual-acuity-suppression")


def blurred(frame, blur):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"blur": blur}, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def roughness(frame):
    """The mean absolute difference between neighbouring pixels, sideways and downward."""
    return (np.abs(np.diff(frame, axis=1)).mean() + np.abs(np.diff(frame, axis=0)).mean()) / 2


@pytest.mark.parametrize("blur", [0.001, 0.005, 0.02, 0.05])
@pytest.mark.parametrize("grey", [0.0, 0.2, 0.5, 1.0])
def test_a_flat_grey_frame_comes_back_unchanged(blur, grey):
    frame = np.full((60, 80, 3), grey)
    assert np.allclose(blurred(frame, blur), frame, atol=1e-9, rtol=0)


def test_it_keeps_the_light_when_the_border_is_one_colour():
    # The mean is kept to the extent that the weights sum to 1 and the edge pixels are repeated outward. A
    # border wider than the blur's reach lets the repeated edge add nothing of its own.
    rng = np.random.default_rng(3)
    frame = np.empty((100, 140, 3))
    frame[:] = [0.9, 0.3, 0.1]
    frame[30:70, 40:100] = rng.random((40, 60, 3))
    for blur in (0.005, 0.02, 0.05):
        out = blurred(frame, blur)
        before = srgb_to_linear(frame).mean(axis=(0, 1))
        after = srgb_to_linear(out).mean(axis=(0, 1))
        assert np.allclose(after, before, atol=1e-6, rtol=0), blur
        assert not np.allclose(out, frame, atol=1e-3), "the frame was not blurred at all"


def test_the_blur_mixes_light_and_not_the_encoded_numbers():
    # Half black, half white: where the two meet, mixing light gives a brighter middle than mixing the numbers.
    frame = np.zeros((40, 80, 3))
    frame[:, 40:] = 1.0
    middle = blurred(frame, 0.05)[20, 39:41].mean()
    assert middle > 0.7, "the middle of an edge between black and white is the mean of the encoded numbers"


def test_the_edges_of_the_frame_do_not_darken():
    frame = np.full((50, 70, 3), 0.8)
    out = blurred(frame, 0.05)
    assert np.allclose(out, 0.8, atol=1e-9)
    ramp = np.repeat(np.linspace(0.2, 0.9, 70)[None, :, None], 50, axis=0).repeat(3, axis=2)
    out = blurred(ramp, 0.02)
    # Repeating the edge pulls the first and last columns toward the inside, and no darker than the ramp's ends.
    assert out[:, 0].min() >= 0.2 - 1e-9 and out[:, -1].max() <= 0.9 + 1e-9
    assert out[:, 0].min() > 0.2 and out[:, -1].max() < 0.9


def test_more_blur_leaves_less_difference_between_neighbours():
    frame = floats(synth.scene())
    levels = [roughness(frame)] + [roughness(blurred(frame, blur)) for blur in (0.005, 0.01, 0.02, 0.04)]
    assert all(later < earlier for earlier, later in zip(levels, levels[1:])), levels
    assert levels[-1] < levels[0] / 4, levels


@pytest.mark.parametrize("blur", [0.01, 0.02, 0.04])
def test_a_white_pixel_on_black_spreads_to_a_spot_of_the_set_width(blur):
    # A wide frame, so that a blur set from the width instead of the height would show.
    height, width = 241, 401
    frame = np.zeros((height, width, 3))
    frame[height // 2, width // 2] = 1.0
    spot = srgb_to_linear(blurred(frame, blur))[..., 1]
    spot = spot / spot.sum()
    wanted = blur * height
    for along, centre, name in ((spot.sum(axis=0), width // 2, "across"), (spot.sum(axis=1), height // 2, "down")):
        where = np.arange(len(along)) - centre
        mean = (along * where).sum()
        spread = np.sqrt((along * (where - mean) ** 2).sum())
        assert abs(spread - wanted) <= 0.05 * wanted, (name, spread, wanted)


def test_the_same_blur_looks_the_same_at_two_sizes():
    small = floats(synth.scene())  # 192 high
    large = floats(synth.scene(512, 384))
    for blur in (0.02, 0.03):
        a = blurred(small, blur)
        b = blurred(large, blur)
        b = b.reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
        levels = np.abs(a - b).mean() * 255
        assert levels < 2, (blur, levels)
    # Without the fraction of the height the two would differ: blur by the same number of pixels at both sizes.
    wrong = blurred(large, 0.03 * 192 / 384).reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
    assert np.abs(blurred(small, 0.03) - wrong).mean() * 255 > 2


def test_a_blur_too_small_to_reach_a_neighbour_changes_almost_nothing():
    frame = floats(synth.scene())
    out = blurred(frame, 0.0001)
    assert np.abs(out - frame).max() < 1e-6
