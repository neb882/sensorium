"""Perspective distortion (FX-26): the whole frame bent by one homography, read in linear light with mirrored edges.

What it does to a dot, a row and a flat frame, at two sizes, and that it adds no flashing to a pan of the photograph,
held still or moved by waves of 2 seconds on every strength.
"""

import numpy as np
import pytest

from conftest import INFO, make, profile_data, use
from sensorium.colour import srgb_to_linear
from sensorium.effects import get_effect
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("perspective-distortion")
OFF = {"stretch": 0.0, "anchor": 0.25, "lean": 0.0, "keystone": 0.0}


def bent(frame, **values):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {**OFF, **values}, INFO)


def dot(height, width, x, y):
    """A black frame with one white pixel."""
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame


def centre(out):
    """The centre of the light of a frame, (x, y) in pixels."""
    weight = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    return np.array([(weight * xs).sum() / weight.sum(), (weight * ys).sum() / weight.sum()])


@pytest.mark.parametrize("stretch", [-0.15, 0.1, 0.15])
def test_a_dot_on_the_anchor_line_stays_on_it_with_stretch_alone(stretch):
    # 0.25 of a height of 201 is row 50, so that the line lies on a row of pixels.
    out = bent(dot(201, 300, 120, 50), stretch=stretch)
    assert np.allclose(centre(out), (120, 50), atol=0.05), centre(out)


@pytest.mark.parametrize("stretch", [-0.1, 0.1])
def test_a_dot_below_the_line_moves_down_by_stretch_times_its_distance_from_it(stretch):
    height, width = 201, 300
    out = bent(dot(height, width, 120, 170), stretch=stretch)
    want = 170 + stretch * (170 - 50)
    assert np.allclose(centre(out), (120, want), atol=0.15), (centre(out), want)


def test_the_anchor_moves_the_line():
    # With the line at the bottom row, a dot at the top moves up out of a picture made taller, and one at the bottom stays.
    out = bent(dot(201, 300, 120, 200), stretch=0.1, anchor=1.0)
    assert np.allclose(centre(out), (120, 200), atol=0.1)
    out = bent(dot(201, 300, 120, 100), stretch=0.1, anchor=1.0)
    assert np.allclose(centre(out), (120, 90), atol=0.15)


@pytest.mark.parametrize("lean", [-0.03, 0.02])
def test_lean_moves_the_top_row_by_lean_times_the_width_and_leaves_the_bottom_row(lean):
    height, width = 180, 321
    out = bent(dot(height, width, 160, 0), lean=lean)
    assert np.allclose(centre(out), (160 + lean * (width - 1), 0), atol=0.05), centre(out)
    picture = np.random.default_rng(3).random((height, width, 3))
    out = bent(picture, lean=lean)
    assert np.allclose(out[-1], picture[-1], atol=1e-12)
    assert not np.allclose(out[0], picture[0], atol=0.01)


def test_keystone_narrows_the_top_and_leaves_the_bottom():
    height, width = 180, 321
    # A dot on the top row 0.3 of the width right of the middle comes in toward the middle by the share.
    out = bent(dot(height, width, 256, 0), keystone=0.1)
    assert np.allclose(centre(out), (160 + 96 * 0.9, 0), atol=0.1), centre(out)
    picture = np.random.default_rng(4).random((height, width, 3))
    assert np.allclose(bent(picture, keystone=0.1)[-1], picture[-1], atol=1e-12)


def test_a_flat_frame_stays_flat():
    frame = np.full((90, 160, 3), (0.2, 0.55, 0.9))
    out = bent(frame, stretch=-0.15, lean=0.03, keystone=-0.1, anchor=0.7)
    assert np.allclose(out, frame, atol=1e-12)
    assert np.array_equal(np.round(out * 255), np.round(frame * 255))


def test_two_sizes_put_a_dot_at_the_same_part_of_the_frame():
    values = {"stretch": 0.12, "lean": 0.02, "keystone": 0.06, "anchor": 0.3}
    small = centre(bent(dot(91, 161, 120, 70), **values)) / (160, 90)
    large = centre(bent(dot(181, 321, 240, 140), **values)) / (320, 180)
    assert np.allclose(small, large, atol=0.003), (small, large)


def test_off_it_returns_the_very_array():
    frame = np.random.default_rng(1).random((20, 30, 3))
    assert bent(frame) is frame
    assert bent(frame, anchor=0.9) is frame


def test_odd_and_thin_shapes_come_back_finite():
    for shape in [(1, 1), (1, 17), (17, 1), (3, 5)]:
        frame = np.random.default_rng(5).random((*shape, 3))
        out = bent(frame, stretch=0.15, lean=-0.03, keystone=0.1)
        assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


def _flashes(profile):
    fps = 24.0
    inputs = pan()[:96]
    outputs = list(render(inputs, parse_profile(profile), 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip was not bent"
    return measure(inputs, fps), measure(outputs, fps)


@pytest.mark.parametrize("wave", [False, True], ids=["held", "waves of 2 seconds"])
def test_bending_a_pan_adds_no_flashing(wave):
    tops = {"stretch": 0.15, "lean": 0.03, "keystone": 0.1}
    if wave:
        # Each strength swings from 0 to the top of its range and back every 2 seconds, the shortest period a profile
        # may have. A swing from the bottom of the range to the top (a depth of the whole top) makes 2.5 flashes a
        # second in one block of this pan, from the stretch alone: that is the bottom of the picture carried 60 pixels
        # up and down each second (docs/reports/FX-26.md).
        params = {name: {"curve": [[0, 0], [1, top / 2]], "waves": [{"period": 2.0, "depth": [[0, 0], [1, top / 2]]}]} for name, top in tops.items()}
    else:
        params = {name: [[0, 0], [1, top]] for name, top in tops.items()}
    before, after = _flashes(profile_data(use("perspective-distortion", **params)))
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block < 2.5, (before, after)
