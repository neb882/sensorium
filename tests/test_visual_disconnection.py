"""Visual disconnection (FX-33): the whole picture drawn back into a smaller window about the centre, a void round it.

Where a dot at the frame's corner lands, the void outside the window, the centre, the round window's corner and axis,
that `dim` flattens the window, and that a pan swung in and out by a wave of 2 seconds adds no flashing.
"""

import numpy as np
import pytest

from conftest import INFO, make, profile_data, use, short_clip
from sensorium import synth
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("visual-disconnection")
OFF = {"distance": 0.0, "void": 0.0, "soft": 0.03, "round": 0.0, "dim": 0.0}


def drawn(frame, **values):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {**OFF, **values}, INFO)


def centre_of_light(out):
    weight = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    return np.array([(weight * xs).sum() / weight.sum(), (weight * ys).sum() / weight.sum()])


@pytest.mark.parametrize("corner", [(0, 0), (1, 0), (0, 1), (1, 1)])
def test_a_dot_at_the_corner_lands_four_tenths_of_the_way_from_the_centre(corner):
    height, width = 181, 321
    frame = np.zeros((height, width, 3))
    x, y = corner[0] * (width - 1), corner[1] * (height - 1)
    frame[y, x] = 1.0
    out = drawn(frame, distance=1.0, soft=0.0)
    cx, cy = (width - 1) / 2, (height - 1) / 2
    want = (cx + 0.4 * (x - cx), cy + 0.4 * (y - cy))
    assert np.allclose(centre_of_light(out), want, atol=1.0), (centre_of_light(out), want)


def test_outside_the_window_is_the_void_and_the_centre_is_the_inputs():
    height, width = 181, 321
    frame = np.random.default_rng(2).random((height, width, 3))
    frame[80:101, 150:171] = (0.9, 0.3, 0.6)  # a flat patch round the centre, (160, 90)
    out = drawn(frame, distance=1.0, soft=0.0, void=0.25)
    # The window is 0.4 of the frame: 128.4 by 72.4 pixels about the centre.
    for x, y in [(0, 0), (160, 50), (160, 130), (93, 90), (227, 90), (300, 170)]:
        assert np.allclose(out[y, x], 0.25, atol=1e-12), (x, y, out[y, x])
    assert np.allclose(out[90, 160], (0.9, 0.3, 0.6), atol=1e-12)
    assert not np.allclose(out[60:121, 100:221], 0.25, atol=0.01)


def test_a_round_window_is_void_in_its_rectangles_corner_and_picture_on_its_axis():
    height, width = 181, 321
    frame = np.ones((height, width, 3))
    out = drawn(frame, distance=1.0, soft=0.0, round=1.0)
    # The rectangle runs from x 95.8 to 224.2 and y 53.8 to 126.2.
    assert np.allclose(out[56, 98], 0.0), out[56, 98]  # just inside the rectangle's corner
    assert np.allclose(out[56, 160], 1.0), out[56, 160]  # on the upright axis, two pixels inside the top
    assert np.allclose(out[90, 98], 1.0), out[90, 98]  # on the level axis, two pixels inside the left
    square = drawn(frame, distance=1.0, soft=0.0, round=0.0)
    assert np.allclose(square[56, 98], 1.0), square[56, 98]


def test_dim_flattens_the_window_of_the_chart():
    chart = synth.chart() / 255.0
    height, width = chart.shape[:2]
    rows, columns = slice(int(height * 0.35), int(height * 0.65)), slice(int(width * 0.35), int(width * 0.65))

    def spread(dim):
        light = srgb_to_linear(drawn(chart, distance=1.0, dim=dim)[rows, columns]) @ LUMINANCE
        return light.std()

    assert spread(1.0) < 0.05 * spread(0.0), (spread(1.0), spread(0.0))
    assert spread(0.5) < spread(0.0)


def test_the_window_grows_out_of_the_whole_frame():
    # As distance leaves 0 the corners and the rim come in gradually, and do not turn to the void at once. On a flat
    # frame, where the shrink itself moves nothing, at distance 0.001 with the roundest window and the widest rim every
    # pixel is within 2 levels of the input; at 0.01 every pixel more than one pixel in from the frame's edge is (the
    # outer pixels lose what the shrink of 0.6 percent leaves of them, about three quarters of a pixel).
    grey = np.full((192, 256, 3), 0.6)
    level = np.round(grey * 255)
    tiny = np.round(drawn(grey, distance=0.001, round=1.0, soft=0.2) * 255)
    assert np.abs(tiny - level).max() <= 2, np.abs(tiny - level).max()
    small = np.round(drawn(grey, distance=0.01, round=1.0, soft=0.2) * 255)
    assert np.abs(small - level)[1:-1, 1:-1].max() <= 2, np.abs(small - level)[1:-1, 1:-1].max()


def test_the_scene_changes_smoothly_with_distance():
    # With the roundest window and the widest rim, the scene through distances 0, 0.01, 0.02 ... 1 changes by little in
    # each step: under 6 levels on average over the picture (4.5 at most, measured), and the first step, from the input,
    # under 5 (3.2, measured; with the window's shape at its set values from the first step, 45.5).
    scene = synth.scene() / 255.0
    before = np.round(scene * 255)
    steps = []
    for distance in np.arange(1, 101) / 100.0:
        out = np.round(drawn(scene, distance=float(distance), round=1.0, soft=0.2) * 255)
        steps.append(np.abs(out - before).mean())
        before = out
    print("mean change a step of 0.01: first", steps[0], "largest", max(steps))
    assert steps[0] < 5.0 and max(steps) < 6.0, (steps[0], max(steps))


def test_off_it_returns_the_very_array():
    frame = np.random.default_rng(1).random((20, 30, 3))
    assert drawn(frame) is frame
    assert drawn(frame, void=0.5, round=1.0, dim=1.0, soft=0.2) is frame


def test_a_flat_frame_stays_flat_in_the_window():
    frame = np.full((90, 160, 3), (0.2, 0.55, 0.9))
    out = drawn(frame, distance=0.5, soft=0.0, void=0.0)
    assert np.allclose(out[45, 80], frame[45, 80], atol=1e-12)
    assert np.allclose(out[30:61, 50:111], frame[30:61, 50:111], atol=1e-12)


def test_odd_and_thin_shapes_come_back_finite():
    for shape in [(1, 1), (1, 17), (17, 1), (3, 5)]:
        frame = np.random.default_rng(5).random((*shape, 3))
        out = drawn(frame, distance=1.0, soft=0.2, round=1.0, dim=1.0, void=0.5)
        assert out.shape == frame.shape and np.isfinite(out).all() and out.min() >= 0 and out.max() <= 1


def test_a_pan_swung_in_and_out_every_2_seconds_adds_no_flashing():
    # Every parameter at the top of its range, and `distance` swung from 0 to 1 and back every 2 seconds, the shortest
    # period a profile may have.
    params = {
        "distance": {"curve": [[0, 0], [1, 0.5]], "waves": [{"period": 2.0, "depth": [[0, 0], [1, 0.5]]}]},
        "void": [[0, 0.5], [1, 0.5]],
        "soft": [[0, 0.2], [1, 0.2]],
        "round": [[0, 1], [1, 1]],
        "dim": [[0, 1], [1, 1]],
    }
    fps = 24.0
    inputs = short_clip(pan(), step=6)  # HK-03: 2 seconds, 160 by 90
    outputs = list(render(inputs, parse_profile(profile_data(use("visual-disconnection", **params))), 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip was not changed"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block < 2.5, (before, after)
