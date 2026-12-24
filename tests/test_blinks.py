"""Slow blinks (FX-30): now and then the view closes to black and opens again.

At `closed` 1 the shut is black and a frame between blinks is the input; with `lids` 1 the lids close from the top and
the bottom and the middle row is the last to go; the gaps between blinks never fall under the floor.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Taking the floor out
(`MIN_GAP` and the close-and-shut part 0, `every` down to 0.2) fails the gap test.
"""

import numpy as np
import pytest

from conftest import make, profile_data, use
from sensorium.effects import FrameInfo, get_effect
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("blinks")
PARAMS = {p.name: p for p in EFFECT.params}
DEFAULTS = {p.name: p.default for p in EFFECT.params}


def values(**given):
    return {**DEFAULTS, **given}


def picture(height=90, width=160):
    """A picture with no black in it, so that a darkened pixel shows."""
    rng = np.random.default_rng(3)
    return 0.2 + 0.8 * rng.random((height, width, 3))


def starts(effect, given, until):
    """The starts of the blinks an instance lays up to `until` seconds, as it lays them while it draws."""
    effect.apply(picture(4, 4), given, FrameInfo(0, until))
    return [s for s in effect.schedule.starts if s <= until]


def test_at_closed_1_the_shut_is_black_and_a_frame_between_blinks_is_the_input():
    frame = picture()
    for lids in (0.0, 0.5, 1.0):
        given = values(closed=1.0, close=0.3, shut=0.4, lids=lids, every=4.0)
        effect = make(EFFECT, 160, 90, fps=24.0)
        # The clip opens from closed: at 0 seconds the first blink is at the end of its shut.
        assert (effect.apply(frame, given, FrameInfo(0, 0.0)) < 1 / 255).all(), lids
        second = starts(effect, given, 30.0)[1]
        assert (effect.apply(frame, given, FrameInfo(1, second + 0.3 + 0.2)) < 1 / 255).all(), "the second blink's shut"
        assert effect.apply(frame, given, FrameInfo(2, second - 0.1)) is frame, "open, just before the second blink"
        assert effect.apply(frame, given, FrameInfo(3, 0.3 + 0.05)) is frame, "open, just after the first"
        assert np.array_equal(effect.apply(frame, given, FrameInfo(4, second + 1.0 + 0.01)), frame)


def test_with_lids_the_top_row_goes_dark_first_and_the_middle_row_is_the_input_mid_close():
    frame = picture()
    given = values(closed=1.0, close=0.4, shut=0.3, lids=1.0, every=5.0)
    effect = make(EFFECT, 160, 90, fps=24.0)
    second = starts(effect, given, 30.0)[1]
    out = effect.apply(frame, given, FrameInfo(0, second + 0.2))  # halfway through the closing
    middle = 45
    assert np.array_equal(out[middle], frame[middle]), "the middle row is the input mid-close"
    assert np.array_equal(out[middle - 10 : middle + 11], frame[middle - 10 : middle + 11])
    assert out[0].mean() < 0.2 * frame[0].mean() and out[-1].mean() < 0.2 * frame[-1].mean(), "the top and the bottom are dark"
    # Down from the top each row is at least as light, as a share of its input, as the one above.
    share = out[:middle].mean(axis=(1, 2)) / frame[:middle].mean(axis=(1, 2))
    assert (np.diff(share) >= -1e-12).all()
    # Evenly, every row loses the same share.
    even = make(EFFECT, 160, 90, fps=24.0).apply(frame, values(closed=1.0, close=0.4, shut=0.3, lids=0.0, every=5.0), FrameInfo(0, second + 0.2))
    assert 0.3 < even[middle].mean() / frame[middle].mean() < 0.9 and not np.array_equal(even[middle], frame[middle])


@pytest.mark.parametrize("seed", range(5))
def test_the_gaps_between_blinks_never_fall_under_the_floor(seed):
    given = values(closed=1.0, every=2.0, uneven=1.0, close=0.1, shut=0.0)
    effect = make(EFFECT, 4, 4, fps=24.0, seed=seed)
    laid = starts(effect, given, 600.0)
    assert len(laid) > 200
    gaps = np.diff(laid[:201])
    floor = max(1.0, 2 * 0.1 + 0.0 + 0.5)  # written out here, not read from the effect
    assert gaps.min() >= floor - 1e-9, gaps.min()
    assert (gaps < floor + 1e-9).sum() > 10, "uneven 1 at every 2 should press some gaps onto the floor"
    # And the view itself: no time at which it starts to close comes less than the floor after the last.
    times = np.arange(0, 200.0, 1 / 120)
    closing = [t for t, a, b in zip(times[1:], [effect.closedness_at(t, given) for t in times], [effect.closedness_at(t, given) for t in times[1:]]) if a == 0.0 and b > 0.0]
    assert np.diff(closing).min() >= floor - 1 / 120 - 1e-9


def test_first_at_0_changes_nothing_and_at_6_the_view_is_open_until_6_seconds():
    """FX-91. At 0 the first blink is where it has always been, written out here. At 6 every frame before 6 seconds is
    the input's own array, the lids then close, and the gaps after it keep the floor and are the gaps of `first` 0."""
    frame = picture(12, 16)
    given = values(closed=1.0, close=0.6, shut=6.0, every=20.0, uneven=0.35, lids=1.0)
    old = make(EFFECT, 16, 12, fps=24.0, seed=4)
    laid = starts(old, {**given, "first": 0.0}, 400.0)
    assert laid[0] == -(0.6 + 6.0)
    assert (old.apply(frame, given, FrameInfo(0, 0.0)) < 1 / 255).all(), "a clip opens from closed eyes at 0"
    late = make(EFFECT, 16, 12, fps=24.0, seed=4)
    then = starts(late, {**given, "first": 6.0}, 400.0)
    assert then[0] == 6.0
    for n in range(6 * 24 + 1):
        assert late.apply(frame, {**given, "first": 6.0}, FrameInfo(n, n / 24)) is frame, n / 24
    assert (late.apply(frame, {**given, "first": 6.0}, FrameInfo(0, 7.0)) < 1 / 255).all(), "shut at 7 seconds"
    count = min(len(laid), len(then))
    assert np.allclose(np.diff(then[:count]), np.diff(laid[:count]))
    tight = make(EFFECT, 4, 4, fps=24.0, seed=1)
    pressed = starts(tight, values(closed=1.0, every=2.0, uneven=1.0, close=0.1, shut=0.0, first=6.0), 300.0)
    assert np.diff(pressed).min() >= 1.0 - 1e-9


def test_a_still_picture_and_the_effect_off_come_back_as_they_are():
    frame = picture()
    assert make(EFFECT, 160, 90).apply(frame, values(closed=1.0), FrameInfo(0, 0.0)) is frame
    assert make(EFFECT, 160, 90, fps=24.0).apply(frame, values(closed=0.0), FrameInfo(0, 0.0)) is frame


def blinking(**params):
    held = {name: [[0, value], [1, value]] for name, value in params.items() if name != "closed"}
    return parse_profile(profile_data(use("blinks", closed=[[0, 0], [1, params["closed"]]], **held)))


TOP = {p.name: p.high for p in EFFECT.params}
