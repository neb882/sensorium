"""Frame rate suppression (FX-26): each frame shown is held and the frames in between are dropped.

The holds are laid on the clip's seconds, every output frame is an input frame, a time that goes back or jumps starts
the memory again, and the stutter adds no flashing to a pan of the photograph.
"""

import math

import numpy as np
import pytest

from conftest import make, profile_data, short_clip, use
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.frame_rate_suppression import EDGE, length
from sensorium.flash import measure
from sensorium.profile import parse_profile
from sensorium.render import render
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("frame-rate-suppression")


def numbered(count):
    """Frames of 6 by 8 that each say their own number, so that any two differ."""
    return [np.full((6, 8, 3), (k % 256, k // 256, 7), np.uint8) for k in range(count)]


def which(outputs, inputs):
    """The number of the input frame each output frame is, byte for byte; it fails if one is none."""
    found = []
    for out in outputs:
        same = [k for k, frame in enumerate(inputs) if np.array_equal(out, frame)]
        assert same, "an output frame is no input frame"
        found.append(same[0])
    return found


def stutter(hold, uneven=0.0):
    return parse_profile(profile_data(use("frame-rate-suppression", hold=[[0, 0], [1, hold]], uneven=[[0, uneven], [1, uneven]])))


@pytest.mark.parametrize("fps", [24.0, 30.0])
def test_at_a_quarter_second_the_picture_changes_about_four_times_a_second_and_each_frame_is_an_input_frame(fps):
    inputs = numbered(int(4 * fps))
    shown = which(list(render(inputs, stutter(0.25), 1.0, fps=fps)), inputs)
    # The frame shown at frame i is the first frame at or after the start of the hold that frame i lies in.
    for i, k in enumerate(shown):
        start = math.floor(i / fps / 0.25 + EDGE) * 0.25
        assert k == math.ceil(start * fps - 1e-6), (i, k, start)
    changes = sum(a != b for a, b in zip(shown, shown[1:]))
    rate = changes / ((len(inputs) - 1) / fps)
    print(fps, "frames a second:", changes, "changes,", rate, "a second")
    assert abs(rate - 4.0) <= 0.3, rate


def test_uneven_holds_differ_and_are_the_hash_s():
    fps = 30.0
    inputs = numbered(150)
    shown = which(list(render(inputs, stutter(0.25, 1.0), 1.0, fps=fps)), inputs)
    starts = sorted(set(shown))
    gaps = {b - a for a, b in zip(starts, starts[1:])}
    assert len(gaps) >= 3, gaps
    lengths = [length(n, 0.25, 1.0, 12345) for n in range(64)]
    assert min(lengths) < 0.1 and max(lengths) > 0.4 and all(0.001 <= x <= 0.5 for x in lengths), lengths


def test_a_time_that_goes_back_starts_again():
    fps = 24.0
    effect = make(EFFECT, 8, 6, fps=fps)
    values = {"hold": 0.25, "uneven": 0.0}
    frames = [np.full((6, 8, 3), k / 100.0) for k in range(60)]
    shown = [effect.apply(frames[i], values, FrameInfo(i, i / fps)) for i in range(30)]
    assert shown[29] is not frames[0] and np.array_equal(shown[29], frames[24])
    # Back to 0.1 seconds: that frame is shown, and the next hold ends a quarter of a second after it.
    out = [effect.apply(frames[40 + j], values, FrameInfo(30 + j, 0.1 + j / fps)) for j in range(12)]
    assert np.array_equal(out[0], frames[40])
    assert all(np.array_equal(o, frames[40]) for o in out[:6])
    assert np.array_equal(out[6], frames[46]) and np.array_equal(out[11], frames[46])


def test_a_jump_forward_of_more_than_a_second_starts_again():
    fps = 24.0
    effect = make(EFFECT, 8, 6, fps=fps)
    values = {"hold": 0.5, "uneven": 0.0}
    frames = [np.full((6, 8, 3), k / 100.0) for k in range(20)]
    for i in range(5):
        effect.apply(frames[i], values, FrameInfo(i, i / fps))
    # 10.3 seconds is not a whole number of half seconds after 0, so only a new start holds that frame for the half
    # second after it.
    out = [effect.apply(frames[5 + j], values, FrameInfo(5 + j, 10.3 + j / fps)) for j in range(13)]
    assert all(np.array_equal(o, frames[5]) for o in out[:12]) and np.array_equal(out[12], frames[17])


def test_a_still_picture_and_a_short_hold_come_back_as_they_are():
    frame = np.random.default_rng(2).random((6, 8, 3))
    assert make(EFFECT, 8, 6).apply(frame, {"hold": 0.5, "uneven": 1.0}, FrameInfo(0, 0.0)) is frame
    effect = make(EFFECT, 8, 6, fps=24.0)
    for i in range(30):
        other = frame * (i / 30)
        assert effect.apply(other, {"hold": 0.0005, "uneven": 0.0}, FrameInfo(i, i / 24)) is other


def test_stuttering_a_pan_adds_no_flashing():
    fps = 24.0
    inputs = short_clip(pan(), step=1)  # HK-03: 2 seconds, 160 by 90
    outputs = list(render(inputs, stutter(0.5, 1.0), 1.0, fps=fps))
    assert any(not np.array_equal(a, b) for a, b in zip(inputs, outputs)), "the clip did not stutter"
    before, after = measure(inputs, fps), measure(outputs, fps)
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= before.worst_block + 1 and after.worst_block < 2.5, (before, after)
