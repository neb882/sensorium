"""Magnification: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import INFO, ROOT, make
from sensorium import synth
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.profile import load_profile
from sensorium.render import render
from sensorium.warp import grid, sample

EFFECT = get_effect("magnification")


def enlarged(frame, zoom, widen=1.0):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"zoom": zoom, "widen": widen}, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def test_it_has_one_strength_parameter_and_nothing_steady():
    assert [(p.name, p.low, p.high, p.default) for p in EFFECT.params] == [("zoom", 0.0, 0.5, 0.0), ("widen", 0.5, 2.0, 1.0)]
    assert [p.name for p in EFFECT.params if p.strength] == ["zoom"]
    assert not any(p.steady for p in EFFECT.params)
    assert EFFECT.flicker is False and EFFECT.index_entry is True


def test_a_zoom_of_zero_gives_the_frame_itself():
    frame = floats(synth.scene())
    assert enlarged(frame, 0.0) is frame


# ---------------------------------------------------------------------------------------------------------------
# Where things go


@pytest.mark.parametrize(
    "zoom, offset, moved",
    [(0.5, (20, 10), (30, 15)), (0.25, (20, 8), (25, 10)), (0.1, (-30, -20), (-33, -22))],
)
def test_a_point_moves_out_from_the_centre_in_proportion(zoom, offset, moved):
    frame = np.zeros((101, 201, 3))
    cx, cy = 100, 50
    frame[cy + offset[1], cx + offset[0]] = 1.0
    out = enlarged(frame, zoom)
    y, x = np.unravel_index(np.argmax(out[..., 1]), out.shape[:2])
    assert (x - cx, y - cy) == moved
    if zoom == 0.5:
        # At 0.5 the read lands on a pixel: the point is carried whole.
        assert out[y, x, 1] == 1.0


@pytest.mark.parametrize("zoom", [0.03, 0.1, 0.5])
def test_a_point_at_the_centre_stays_the_brightest_there(zoom):
    frame = np.zeros((101, 201, 3))
    frame[50, 100] = 1.0
    out = enlarged(frame, zoom)
    assert np.unravel_index(np.argmax(out[..., 1]), out.shape[:2]) == (50, 100)
    assert out[50, 100, 1] == 1.0


def test_the_outer_part_of_the_picture_is_lost_past_the_frames_edges():
    frame = np.zeros((101, 201, 3))
    frame[:, :4] = frame[:, -4:] = frame[:3] = frame[-3:] = 1.0
    out = enlarged(frame, 0.1)
    assert out.max() == 0.0, "a border within 10 percent of the size is pushed out of the frame"
    # A smaller zoom loses less: at 0.05 a border of 8 pixels is still there at the left.
    frame = np.zeros((101, 201, 3))
    frame[:, :8] = 1.0
    assert enlarged(frame, 0.05)[50, 0, 1] > 0.0


# ---------------------------------------------------------------------------------------------------------------
# What stays and what is exact


def test_a_flat_frame_stays_flat_to_the_last_bit_at_any_zoom():
    rng = np.random.default_rng(3)
    colours = [np.full(3, g) for g in (0.0, 0.2, 0.5, 0.7371, 1.0)] + [rng.random(3) for _ in range(8)]
    for height, width in ((60, 80), (41, 53), (53, 41)):
        for colour in colours:
            frame = np.broadcast_to(colour, (height, width, 3)).copy()
            for zoom in (0.001, 0.03, 0.1, 0.3, 0.5):
                assert np.array_equal(enlarged(frame, zoom), frame), (height, width, colour, zoom)


def test_enlarging_by_a_whole_number_of_halves_is_exact():
    # At zoom 0.5 the output pixel k to the right of the centre reads the input pixel 2k/3 away. At 3 to the right
    # that is 2 to the right: a pixel of the grid, so nothing is mixed.
    rng = np.random.default_rng(5)
    frame = rng.random((31, 41, 3))
    out = enlarged(frame, 0.5)
    cx, cy = 20, 15
    for k in (-6, -3, 0, 3, 6):
        for j in (-6, -3, 0, 3, 6):
            want = srgb_to_linear(frame[cy + 2 * (j // 3), cx + 2 * (k // 3)])
            assert np.array_equal(srgb_to_linear(out[cy + j, cx + k]), want), (k, j)


def test_the_mix_is_of_light_not_of_the_numbers_of_the_picture():
    # Width 5, centre 2, zoom 0.5: the output pixel 0 reads 2/3 of the way from the input's pixel 0 to its pixel 1.
    frame = np.zeros((5, 5, 3))
    frame[:, 1:] = 1.0
    out = enlarged(frame, 0.5)
    third = 2.0 - 2.0 / 1.5  # where output pixel 0 reads, in pixels
    assert third == pytest.approx(2.0 / 3.0)
    assert out[2, 0, 1] == pytest.approx(float(linear_to_srgb(np.array(third))), abs=1e-12)
    assert out[2, 0, 1] > 0.8, "mixing the numbers themselves would give 0.667"


def test_the_result_never_lies_outside_the_picture_it_read():
    frame = floats(synth.scene())
    for zoom in (0.03, 0.3, 0.5):
        out = enlarged(frame, zoom)
        assert out.min() >= frame.min() and out.max() <= frame.max()


@pytest.mark.parametrize("shape", [(41, 53), (53, 41)])
def test_odd_shapes_render_and_the_centre_pixel_keeps_its_value(shape):
    rng = np.random.default_rng(7)
    frame = rng.random((*shape, 3))
    cy, cx = (shape[0] - 1) // 2, (shape[1] - 1) // 2
    for zoom in (0.03, 0.3, 0.5):
        out = enlarged(frame, zoom)
        assert out.shape == frame.shape
        assert np.array_equal(out[cy, cx], frame[cy, cx])
        assert 0.0 <= out.min() and out.max() <= 1.0


def test_two_sizes_agree_on_where_the_edge_of_a_disc_is_as_a_part_of_the_height():
    def edges(width, height, zoom):
        y, x = np.mgrid[0:height, 0:width]
        # A disc off the centre, drawn in parts of the height from the pixel's middle.
        inside = np.hypot((x + 0.5) / height - 0.62, (y + 0.5) / height - 0.45) < 0.22
        frame = np.where(inside[..., None], np.array([0.9, 0.6, 0.2]), np.array([0.05, 0.1, 0.3]))
        out = enlarged(frame, zoom)
        lit = out[..., 0] > 0.5
        columns, rows = np.flatnonzero(lit.any(axis=0)), np.flatnonzero(lit.any(axis=1))
        return np.array([columns[0], columns[-1] + 1, rows[0], rows[-1] + 1]) / height

    for zoom in (0.1, 0.3):
        small, large = edges(320, 180, zoom), edges(640, 360, zoom)
        assert np.abs(small - large).max() <= 1 / 180 + 1e-12, (zoom, small, large)
        # The test would pass on a frame that did nothing: the disc has grown by the zoom.
        unchanged = edges(320, 180, 0.0)
        assert (small[1] - small[0]) / (unchanged[1] - unchanged[0]) == pytest.approx(1 + zoom, abs=0.02)


def test_an_enlarged_picture_is_softer():
    def sharpness(picture):
        luma = picture.mean(-1)
        return np.abs(4 * luma[1:-1, 1:-1] - luma[:-2, 1:-1] - luma[2:, 1:-1] - luma[1:-1, :-2] - luma[1:-1, 2:]).mean()

    frame = floats(synth.scene())
    seen = [sharpness(enlarged(frame, zoom)) for zoom in (0.0, 0.03, 0.1, 0.3)]
    assert seen == sorted(seen, reverse=True) and seen[-1] < 0.8 * seen[0], seen


# ---------------------------------------------------------------------------------------------------------------
# Wider than it is tall (`widen`, FX-16)


def before_widen(frame, zoom):
    """The effect as it was before `widen` (FX-16), copied here so that `widen` 1 can be held to it."""
    if zoom == 0.0:
        return frame
    height, width = frame.shape[:2]
    cx, cy = (width - 1) / 2.0, (height - 1) / 2.0
    x, y = grid(height, width)
    px = np.clip(cx + (x - cx) / (1.0 + zoom), 0.0, width - 1.0)
    py = np.clip(cy + (y - cy) / (1.0 + zoom), 0.0, height - 1.0)
    out = linear_to_srgb(sample(srgb_to_linear(frame), px, py))
    x0, y0 = np.floor(px).astype(np.intp), np.floor(py).astype(np.intp)
    x1 = np.where(px > x0, np.minimum(x0 + 1, width - 1), x0)
    y1 = np.where(py > y0, np.minimum(y0 + 1, height - 1), y0)
    around = (frame[y0, x0], frame[y0, x1], frame[y1, x0], frame[y1, x1])
    return np.clip(out, np.minimum.reduce(around), np.maximum.reduce(around))


@pytest.mark.parametrize("picture", [synth.chart(), synth.scene()], ids=["chart", "scene"])
@pytest.mark.parametrize("zoom", [0.03, 0.2, 0.5])
def test_a_widen_of_one_gives_the_pixels_of_the_effect_before_widen(picture, zoom):
    frame = floats(picture)
    assert np.array_equal(enlarged(frame, zoom, 1.0), before_widen(frame, zoom))
    # The test would pass if `widen` were never read: away from 1 it changes the picture.
    assert not np.array_equal(enlarged(frame, zoom, 1.5), before_widen(frame, zoom))


@pytest.mark.parametrize("offset, moved", [((20, 10), (26, 12)), ((-30, -20), (-39, -24))])
def test_a_point_moves_further_sideways_than_up_and_down_by_widen(offset, moved):
    # At zoom 0.2 and widen 1.5 the picture is made 1.3 times its size sideways and 1.2 times up and down.
    frame = np.zeros((101, 201, 3))
    cx, cy = 100, 50
    frame[cy + offset[1], cx + offset[0]] = 1.0
    out = enlarged(frame, 0.2, 1.5)
    y, x = np.unravel_index(np.argmax(out[..., 1]), out.shape[:2])
    assert (x - cx, y - cy) == moved


def test_a_flat_frame_stays_flat_to_the_last_bit_at_the_ends_of_widen():
    rng = np.random.default_rng(11)
    colours = [np.full(3, g) for g in (0.0, 0.2, 0.7371, 1.0)] + [rng.random(3) for _ in range(6)]
    for height, width in ((60, 80), (41, 53), (53, 41)):
        for colour in colours:
            frame = np.broadcast_to(colour, (height, width, 3)).copy()
            for zoom in (0.03, 0.2, 0.5):
                for widen in (0.5, 2.0):
                    assert np.array_equal(enlarged(frame, zoom, widen), frame), (height, width, colour, zoom, widen)


def test_the_test_profile_renders_the_effect_at_its_curve():
    profile = load_profile(ROOT / "tests/profiles/magnification.json")
    frame = synth.scene()
    assert np.array_equal(list(render([frame], profile, 0.0))[0], frame)
    got = list(render([frame], profile, 1.0))[0]
    want = np.round(np.clip(enlarged(floats(frame), 0.3), 0.0, 1.0) * 255).astype(np.uint8)
    assert np.abs(got.astype(int) - want.astype(int)).max() <= 1
    assert not np.array_equal(got, frame)
