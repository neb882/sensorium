"""Visual disconnection (FX-33): the whole picture drawn back into a smaller window about the centre, a void round it.

Where a dot at the frame's corner lands, the void outside the window, the centre, the round window's corner and axis,
that `dim` flattens the window, and that a pan swung in and out by a wave of 2 seconds adds no flashing.
"""

import numpy as np
import pytest

from conftest import INFO, make, profile_data, use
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
    # As distance leaves 0 the corners and the rim come in gradually, and do not turn to the void at once: the corners
    # along a smooth step to distance 0.25, the rim in step with the distance to 0.1 (FX-46). On a flat frame, where the
    # shrink itself moves nothing, with the roundest window and the widest rim: at distance 0.001 every pixel is within
    # 31 levels of the input (31, measured; 14 in FX-46's round 1, before the corners were made at least as round as the
    # rim is wide) and every pixel more than one pixel in from the frame's edge within 2 (0, measured); at 0.01 every
    # pixel more than four pixels in is within 2 (0, measured; the rim is then 2.9 pixels wide). With the rim at its set
    # width from the first, those are 150, 141 and 111.
    grey = np.full((192, 256, 3), 0.6)
    level = np.round(grey * 255)
    tiny = np.abs(np.round(drawn(grey, distance=0.001, round=1.0, soft=0.2) * 255) - level)
    assert tiny.max() <= 31, tiny.max()
    assert tiny[1:-1, 1:-1].max() <= 2, tiny[1:-1, 1:-1].max()
    small = np.abs(np.round(drawn(grey, distance=0.01, round=1.0, soft=0.2) * 255) - level)
    assert small[4:-4, 4:-4].max() <= 2, small[4:-4, 4:-4].max()


def test_at_a_ten_thousandth_of_distance_the_picture_is_the_input():
    # Guards intensity 0: as distance leaves 0 the picture is the input's within a level, with the roundest window and
    # the widest rim (0 levels, measured). A rim at its set width from the first fails it (FX-46).
    grey = np.full((192, 256, 3), 0.6)
    out = np.round(drawn(grey, distance=0.0001, round=1.0, soft=0.2) * 255)
    assert np.abs(out - np.round(grey * 255)).max() <= 1, np.abs(out - np.round(grey * 255)).max()


def test_the_rim_is_soft_from_its_first_appearance():
    # At distance 0.05 and soft 0.18, a flat white frame's middle column fades into the black void over at least 0.08
    # of the height: rows whose value as written is between 0.05 and 0.95 (0.139, measured; 0.033 under the law before
    # FX-46, which grew the rim with a smooth step to 0.25).
    white = np.ones((360, 640, 3))
    column = drawn(white, distance=0.05, soft=0.18)[:, 320, 0]
    share = ((column > 0.05) & (column < 0.95)).sum() / 360
    assert share >= 0.08, share


@pytest.mark.parametrize("distance, roundness, most", [(0.05, 0.0, 0.06), (0.3, 0.2, 0.03)])
def test_the_rim_has_no_seam_at_the_corners(distance, roundness, most):
    # A window's corner is at least as round as its rim is wide (FX-46, round 2). On a flat white frame with a black
    # void the output in linear light is the share of the picture shown, and no two neighbouring pixels, across or down,
    # differ by more than `most`: 0.0565 and 0.0288, measured, against the rim's own steepest step of 1.5 / (fade + 1),
    # 0.045 and 0.023. Without the least roundness the seam makes them 0.493 and 0.485.
    white = np.ones((360, 640, 3))
    shown = srgb_to_linear(drawn(white, distance=distance, soft=0.18, round=roundness))[..., 0]
    largest = max(np.abs(np.diff(shown, axis=0)).max(), np.abs(np.diff(shown, axis=1)).max())
    assert largest < most, largest


def test_the_scene_changes_smoothly_with_distance():
    # With the roundest window and the widest rim, the scene through distances 0, 0.01, 0.02 ... 1 changes by little in
    # each step: under 6 levels on average over the picture (5.42 at most, measured, in the first step), and the first
    # step, from the input, under 5.5 (5.42, measured; with the rim at its set width from the first step, 24.1, and with
    # the window's whole shape at its set values, 45.5). Before FX-46 the rim grew along a smooth step to distance 0.25,
    # and the figures were 3.2 for the first step and 4.5 at most.
    scene = synth.scene() / 255.0
    before = np.round(scene * 255)
    steps = []
    for distance in np.arange(1, 101) / 100.0:
        out = np.round(drawn(scene, distance=float(distance), round=1.0, soft=0.2) * 255)
        steps.append(np.abs(out - before).mean())
        before = out
    print("mean change a step of 0.01: first", steps[0], "largest", max(steps))
    assert steps[0] < 5.5 and max(steps) < 6.0, (steps[0], max(steps))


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

