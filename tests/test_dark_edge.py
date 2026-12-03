"""Dark edge: the numbers behind its one-line summary, and the edge as moving smoke (FX-31)."""

import json

import numpy as np
import pytest

from conftest import INFO, ROOT, make
from sensorium import flash, synth
from sensorium.colour import linear_to_srgb, srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("dark-edge")
PICTURES = [synth.chart(), synth.scene()]
IDS = ["chart", "scene"]


def floats(picture):
    return picture.astype(np.float64) / 255.0


def flat(value, width, height):
    return np.full((height, width, 3), value, dtype=np.float64)


def values(darkness, reach=0.5, **more):
    """Every parameter's value: the ones given, and each other at its default."""
    out = {p.name: p.default for p in EFFECT.params}
    out.update(darkness=darkness, reach=reach, **more)
    return out


def run(frame, darkness, reach=0.5):
    return make(EFFECT, frame.shape[1], frame.shape[0]).apply(frame, values(darkness, reach), INFO)


def rho_of(width, height):
    """Each pixel's distance from the frame's centre as a share of the centre's distance to a corner, worked out
    here on its own and not with the effect's code."""
    y, x = np.mgrid[0:height, 0:width]
    from_centre = np.sqrt((x - (width - 1) / 2) ** 2 + (y - (height - 1) / 2) ** 2)
    return from_centre / np.sqrt(((width - 1) / 2) ** 2 + ((height - 1) / 2) ** 2)


def weight_of(width, height, reach):
    s = np.clip((rho_of(width, height) - (1 - reach)) / reach, 0.0, 1.0)
    return s * s * (3 - 2 * s)


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("reach", [0.3, 0.5, 0.9])
def test_every_pixel_inside_the_reach_is_the_input_exactly(picture, reach):
    frame = floats(picture)
    out = run(frame, 0.8, reach)
    height, width = frame.shape[:2]
    # A pixel exactly on the ring could fall either side of it by one rounding, so the ring is left out.
    inside = rho_of(width, height) < 1 - reach - 1e-9
    assert inside.sum() > 100
    assert np.array_equal(out[inside], frame[inside])
    outside = rho_of(width, height) > 1 - reach + 1e-3
    assert (out[outside] != frame[outside]).any()


@pytest.mark.parametrize("size", [(64, 40), (40, 64)], ids=["wider than tall", "taller than wide"])
@pytest.mark.parametrize("darkness,reach", [(0.9, 0.5), (0.4, 0.2), (1.0, 1.0)])
def test_on_flat_white_every_pixel_is_one_minus_darkness_times_its_weight(size, darkness, reach):
    width, height = size
    out = run(flat(1.0, width, height), darkness, reach)
    expected = 1 - darkness * weight_of(width, height, reach)
    assert np.allclose(srgb_to_linear(out), expected[..., None], atol=1e-9, rtol=0)
    # The test is only worth something if the weight takes both ends of its range.
    assert expected.max() > 0.99 and expected.min() == pytest.approx(1 - darkness)


@pytest.mark.parametrize("size", [(64, 40), (40, 64), (33, 33)])
def test_the_four_corners_agree_and_the_picture_is_the_same_flipped(size):
    width, height = size
    out = run(flat(0.6, width, height), 0.7, 0.5)
    corners = [out[0, 0], out[0, -1], out[-1, 0], out[-1, -1]]
    assert all(np.array_equal(corners[0], c) for c in corners)
    assert corners[0][0] < 0.6
    assert np.array_equal(out, out[:, ::-1])
    assert np.array_equal(out, out[::-1, :])


def test_along_the_line_from_the_centre_to_a_corner_the_output_never_rises():
    out = run(flat(0.8, 41, 41), 0.9, 0.6)
    line = out[20:, 20:][np.arange(21), np.arange(21), 0]  # the diagonal from the centre pixel to the corner
    assert line[0] == 0.8
    assert (np.diff(line) <= 1e-12).all()
    assert line[-1] < line[0] - 0.1
    # And for every pixel of a frame that is not square: further out is never brighter.
    wide = run(flat(0.8, 64, 40), 0.9, 0.6)[..., 0]
    order = np.argsort(rho_of(64, 40).ravel(), kind="stable")
    assert (np.diff(wide.ravel()[order]) <= 1e-12).all()


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("reach", [0.3, 1.0])
def test_the_ratio_between_channels_in_linear_light_is_unchanged(picture, reach):
    frame = floats(picture)
    before, after = srgb_to_linear(frame), srgb_to_linear(run(frame, 0.8, reach))
    # Cross-multiplied, so that a black pixel (which has no ratio) is held to its channels staying equal too.
    assert np.allclose(after[..., 0] * before[..., 1], after[..., 1] * before[..., 0], atol=1e-9, rtol=0)
    assert np.allclose(after[..., 1] * before[..., 2], after[..., 2] * before[..., 1], atol=1e-9, rtol=0)
    # The test is only worth something if the picture changed, and the chart has colour to lose.
    assert np.abs(after - before).max() > 0.05
    assert np.abs(before[..., 0] - before[..., 1]).max() > 0.3


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_more_darkness_never_leaves_a_pixel_brighter(picture):
    frame = floats(picture)
    low, high = run(frame, 0.3), run(frame, 0.6)
    assert (high <= low + 1e-12).all()
    assert (high < low - 1e-3).any()


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_more_reach_never_leaves_a_pixel_brighter(picture):
    frame = floats(picture)
    low, high = run(frame, 0.7, 0.3), run(frame, 0.7, 0.7)
    assert (high <= low + 1e-12).all()
    assert (high < low - 1e-3).any()


@pytest.mark.parametrize("darkness,reach", [(0.5, 0.5), (0.9, 0.3)])
def test_the_same_settings_at_two_sizes_agree_to_one_level(darkness, reach):
    small = run(flat(0.5, 256, 192), darkness, reach)
    large = run(flat(0.5, 512, 384), darkness, reach)
    reduced = large.reshape(192, 2, 256, 2, 3).mean(axis=(1, 3))
    assert np.abs(reduced - small).max() * 255 <= 1.0
    # The test is only worth something if the edge is more than a level darker than the middle.
    assert (small[96, 128] - small[0, 0]).max() * 255 > 10


def test_with_darkness_at_zero_the_frame_comes_back_as_the_input_itself():
    frame = floats(synth.scene())
    assert make(EFFECT, 256, 192).apply(frame, values(0.0, 0.9), INFO) is frame


@pytest.mark.parametrize("size", [(1, 1), (1, 9), (9, 1), (2, 2)])
def test_a_frame_with_no_middle_or_one_pixel_wide_does_not_fail(size):
    width, height = size
    with np.errstate(all="raise"):  # a division by a zero distance would be a warning, not a failure, without this
        out = run(flat(0.7, width, height), 0.9, 1.0)
    assert out.shape == (height, width, 3) and np.isfinite(out).all()
    assert out.max() <= 0.7


def test_it_does_not_write_into_its_input():
    frame = floats(synth.chart())
    copy = frame.copy()
    run(frame, 0.9, 1.0)
    assert np.array_equal(frame, copy)


def test_an_input_a_hair_over_one_does_not_leave_the_output_over_one():
    # Rounding in an earlier effect can leave a pixel a hair over 1. The output is held to 0 to 1 all the same.
    out = run(flat(1.0 + 1e-9, 64, 40), 1e-6, 1.0)
    assert out.max() <= 1.0
    assert (out < 1.0).any()


# --- the edge as moving smoke (FX-31) ---------------------------------------------------------------------------


def at(width, height, settings, seconds=0.0, fps=24.0, seed=0, frame=None):
    """One frame through one instance of the effect, made as the renderer makes it, at these seconds."""
    frame = flat(0.7, width, height) if frame is None else frame
    effect = make(EFFECT, width, height, fps=fps, seed=seed)
    return effect.apply(frame, settings, FrameInfo(int(seconds * 24), seconds))


def todays(frame, darkness, reach):
    """The still, smooth edge as it was before FX-31, with the arithmetic it had then, so that the two can be held
    to the same array."""
    height, width = frame.shape[:2]
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    rho = np.hypot(x - (width - 1) / 2, y - (height - 1) / 2) / np.hypot((width - 1) / 2, (height - 1) / 2)
    s = np.clip((rho - (1.0 - reach)) / reach, 0.0, 1.0)
    weight = s * s * (3.0 - 2.0 * s)
    out = frame.copy()
    edge = weight > 0.0
    out[edge] = np.clip(linear_to_srgb(srgb_to_linear(frame[edge]) * (1 - darkness * weight[edge])[:, None]), 0, 1)
    return out


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
def test_with_smoke_surge_and_spare_at_zero_the_edge_is_todays_whatever_drift_loop_and_time(picture):
    frame = floats(picture)
    height, width = frame.shape[:2]
    wanted = todays(frame, 0.9, 0.5)
    for drift, loop, seconds in [(0.03, 10.0, 0.0), (0.2, 4.0, 3.7), (0.0, 30.0, 11.0)]:
        got = at(width, height, values(0.9, 0.5, drift=drift, loop=loop), seconds, frame=frame)
        assert np.array_equal(got, wanted), (drift, loop, seconds)


def test_with_smoke_the_render_is_repeatable_and_a_seed_gives_its_own():
    settings = values(0.9, 0.5, smoke=1.0, surge=1.0, spare=0.7, drift=0.1)
    first = at(96, 54, settings, 2.5, seed=3)
    assert np.array_equal(first, at(96, 54, settings, 2.5, seed=3))
    assert not np.array_equal(first, at(96, 54, settings, 2.5, seed=4))


def test_a_still_picture_is_the_frame_at_zero_seconds():
    settings = values(0.9, 0.5, smoke=1.0, surge=1.0, spare=0.7, drift=0.2)
    still = at(96, 54, settings, 5.0, fps=None)
    assert np.array_equal(still, at(96, 54, settings, 0.0))
    assert not np.array_equal(still, at(96, 54, settings, 5.0))


def test_with_smoke_the_ring_is_not_round_and_the_centre_keeps_the_inputs_numbers():
    width, height = 160, 90
    rho = rho_of(width, height)
    ring = (rho > 0.82) & (rho < 0.83)
    smooth = at(width, height, values(0.9, 0.5))[..., 0]
    smoky = at(width, height, values(0.9, 0.5, smoke=1.0))[..., 0]
    # Without smoke every pixel of the thin ring is about as dark as the next; with it they differ by much more.
    assert np.ptp(smooth[ring]) < 0.03
    assert np.ptp(smoky[ring]) > 0.2
    # Smoke moves the start of the darkening in by a quarter at most, so nothing within 0.2 of the way out moves.
    centre = rho < 0.2
    assert np.array_equal(smoky[centre], np.full(centre.sum(), 0.7))


@pytest.mark.parametrize("smoke, drift", [(0.0, 0.03), (1.0, 0.0)])
def test_with_surge_the_edge_is_darkest_at_half_a_loop_and_lightest_at_its_ends(smoke, drift):
    settings = values(0.9, 0.5, smoke=smoke, drift=drift, surge=1.0, loop=10.0)
    times = np.arange(0.0, 10.01, 0.5)
    means = np.array([at(96, 54, settings, t).mean() for t in times])
    assert times[np.argmin(means)] == 5.0
    assert means[0] == means.max() and means[-1] == means.max()
    assert means.max() - means.min() > 0.02  # the surge is something to see


@pytest.mark.parametrize("picture", PICTURES, ids=IDS)
@pytest.mark.parametrize("smoke", [0.0, 1.0])
def test_with_spare_at_one_the_bottom_rows_middle_is_the_input(picture, smoke):
    frame = floats(picture)
    height, width = frame.shape[:2]
    settings = values(1.0, 1.0, smoke=smoke, surge=1.0, spare=1.0)
    out = at(width, height, settings, 5.0, frame=frame)
    middle = slice(width // 2 - width // 6, width // 2 + width // 6 + 1)
    assert np.array_equal(out[-1, middle], frame[-1, middle])
    # The test is only worth something if the bottom row is darkened without the spare, and its corners still are.
    plain = at(width, height, values(1.0, 1.0, smoke=smoke, surge=1.0), 5.0, frame=frame)
    assert (plain[-1, middle] != frame[-1, middle]).any()
    assert (out[-1, 0] < frame[-1, 0]).any() or (out[-1, -1] < frame[-1, -1]).any()


SMOKY = ROOT / "tests/profiles/smoky-edge.json"


def smoky_profile(**held):
    """tests/profiles/smoky-edge.json, with some parameters held at other values."""
    data = json.loads(SMOKY.read_text(encoding="utf8"))
    params = data["effects"][0]["params"]
    for name, value in held.items():
        params[name] = [[0, 0], [1, value]] if name == "darkness" else [[0, value]]
    return parse_profile(data)


@pytest.mark.parametrize("held", [{}, {"darkness": 1.0, "drift": 0.2, "loop": 4.0}], ids=["as it is", "at the top of its ranges"])
def test_the_smoky_edge_keeps_the_pan_under_the_limit(held):
    fps = 24.0
    inputs = pan()
    outputs = list(render(inputs, smoky_profile(**held), 1.0, fps=fps))
    before, after = flash.measure(inputs, fps), flash.measure(outputs, fps)
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block <= 2.5, (before, after)
    assert not after.over_area
