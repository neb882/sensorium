"""Sudden jolts (FX-30): now and then the whole picture is knocked a small way in one direction and settles back.

At the height of a knock a dot moves by `size` times the fitted height, and `settle` after the start it is back; the
gaps between jolts never fall under the floor; and at the ends of the ranges the jolts add no flashing to a pan of the
photograph past one flash a second.
"""

import math

import numpy as np
import pytest

from conftest import make, profile_data, use
from sensorium.colour import srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_blinks import long_pan

EFFECT = get_effect("jolts")
PARAMS = {p.name: p for p in EFFECT.params}
DEFAULTS = {p.name: p.default for p in EFFECT.params}


def values(**given):
    return {**DEFAULTS, **given}


def dot(height, width):
    """A soft white dot on black at the middle of the frame."""
    y, x = np.mgrid[0:height, 0:width]
    light = np.exp(-((x - width / 2) ** 2 + (y - height / 2) ** 2) / (2 * 3.0**2))
    return np.repeat(light[..., None], 3, axis=2)


def centre(frame):
    """Where the light of a frame is, by its mean in linear light: (x, y) in pixels."""
    light = srgb_to_linear(frame).mean(axis=2)
    y, x = np.mgrid[0 : frame.shape[0], 0 : frame.shape[1]]
    return np.array([(light * x).sum(), (light * y).sum()]) / light.sum()


def starts(effect, given, until):
    effect.apply(dot(4, 4), given, FrameInfo(0, until))
    return [s for s in effect.schedule.starts if s <= until]


@pytest.mark.parametrize("size", [(180, 320), (320, 180)], ids=["wide", "tall"])
@pytest.mark.parametrize("settle", [0.1, 0.5, 1.5])
def test_a_knock_moves_a_dot_by_size_times_the_fitted_height_and_it_is_back_after_settle(size, settle):
    height, width = size
    fitted = min(height, 9 * width / 16)
    frame = dot(height, width)
    home = centre(frame)
    given = values(size=0.05, settle=settle, every=3.0)
    effect = make(EFFECT, width, height, fps=24.0)
    laid = starts(effect, given, 40.0)
    directions = []
    for n, start in enumerate(laid[:6]):
        knocked = centre(effect.apply(frame, given, FrameInfo(0, start))) - home
        assert abs(np.hypot(*knocked) - 0.05 * fitted) <= 1.0, (n, knocked, 0.05 * fitted)
        directions.append(math.atan2(knocked[1], knocked[0]))
        back = centre(effect.apply(frame, given, FrameInfo(0, start + settle))) - home
        assert np.hypot(*back) <= 0.1 * 0.05 * fitted, (n, back)
        assert effect.apply(frame, given, FrameInfo(0, start + settle + 0.01)) is frame
        # Part of the way through, it has swung past its place the other way, by less.
        swing = centre(effect.apply(frame, given, FrameInfo(0, start + 0.55 * settle))) - home
        assert np.dot(swing, knocked) < 0 and np.hypot(*swing) < 0.3 * np.hypot(*knocked)
    assert len({round(d, 2) for d in directions}) == len(directions), "each jolt has a direction of its own"


@pytest.mark.parametrize("seed", range(5))
@pytest.mark.parametrize("settle", [0.1, 1.5])
def test_the_gaps_between_jolts_never_fall_under_the_floor(seed, settle):
    given = values(size=0.05, every=2.0, uneven=1.0, settle=settle)
    effect = make(EFFECT, 4, 4, fps=24.0, seed=seed)
    laid = starts(effect, given, 900.0)
    assert len(laid) > 200
    gaps = np.diff(laid[:201])
    floor = max(1.0, settle + 0.5)  # written out here, not read from the effect
    assert gaps.min() >= floor - 1e-9, gaps.min()
    assert (gaps < floor + 1e-9).sum() > 5, "uneven 1 at every 2 should press some gaps onto the floor"


def test_a_still_picture_the_effect_off_and_a_frame_between_jolts_come_back_as_they_are():
    frame = dot(90, 160)
    assert make(EFFECT, 160, 90).apply(frame, values(size=0.05), FrameInfo(0, 0.0)) is frame
    assert make(EFFECT, 160, 90, fps=24.0).apply(frame, values(size=0.0), FrameInfo(0, 0.0)) is frame
    effect = make(EFFECT, 160, 90, fps=24.0)
    assert effect.apply(frame, values(size=0.05), FrameInfo(0, 0.6)) is frame
    assert not np.array_equal(effect.apply(frame, values(size=0.05), FrameInfo(0, 0.0)), frame), "the first jolt is at 0"


def jolting(**params):
    held = {name: [[0, value], [1, value]] for name, value in params.items() if name != "size"}
    return parse_profile(profile_data(use("jolts", size=[[0, 0], [1, params["size"]]], **held)))


TOP = {p.name: p.high for p in EFFECT.params}
CASES = {
    "the top of every range": (TOP, 48),
    "the least gap, settling slowly": ({**TOP, "every": PARAMS["every"].low}, 24),
    "the least gap, settling fast": ({**TOP, "every": PARAMS["every"].low, "settle": PARAMS["settle"].low}, 24),
    "the least gap, at the default settle": ({**TOP, "every": PARAMS["every"].low, "settle": PARAMS["settle"].default}, 24),
}


@pytest.mark.parametrize("case", CASES)
def test_jolting_a_pan_adds_no_flashing_past_one_a_second(case):
    params, seconds = CASES[case]
    fps = 24.0
    inputs = long_pan(seconds)
    outputs = list(render(inputs, jolting(**params), 1.0, fps=fps))
    assert sum(not np.array_equal(a, b) for a, b in zip(inputs, outputs)) > 2, "nothing was knocked"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print(case, "worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after; whole frame", after.whole_frame)
    assert after.worst_block <= 3 and not after.over_area, after
    assert after.worst_block <= before.worst_block + 1, (before, after)
