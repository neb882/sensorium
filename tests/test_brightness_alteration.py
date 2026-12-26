"""Brightness alteration: the numbers behind its one-line summary.

Most checks run on the `chart`, which has pixels of every brightness and every colour. They compare in linear
light, where the effect works. At the end, that the bright places can be spared a brightening (`spare`, FX-108) without
anything changing places.
"""

import numpy as np
import pytest

from conftest import make
from sensorium import synth
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.brightness_alteration import shoulder

EFFECT = get_effect("brightness-alteration")
PARAMS = {p.name: p for p in EFFECT.params}
CHART = synth.chart().astype(np.float64) / 255.0
STOPS = [-3.0, -1.0, 0.5, 2.0]


def run(frame, stops, swell=0.0, period=4.0, seconds=0.0, fps=None, warmth=0.0, spare=0.0):
    instance = make(EFFECT, frame.shape[1], frame.shape[0], fps=fps)
    values = {"stops": stops, "swell": swell, "period": period, "warmth": warmth, "spare": spare}
    return instance.apply(frame, values, FrameInfo(0, seconds))


def linear(frame):
    return srgb_to_linear(frame)


@pytest.mark.parametrize("stops", STOPS)
def test_a_steady_change_multiplies_the_light_by_two_to_the_stops_where_it_stays_below_white(stops):
    before, after = linear(CHART), linear(run(CHART, stops))
    wanted = before * 2.0**stops
    # Below the knee of the roll-off (FX-38), 1 / sqrt(gain) for a gain above 1, the light is the plain product.
    knee = min(1.0, 2.0 ** (-stops / 2))
    kept = np.broadcast_to((wanted.max(axis=-1) <= knee)[..., None], wanted.shape)
    assert np.allclose(after[kept], wanted[kept], atol=1e-9)
    # The test is only worth something if a good part of the chart stays below white and a good part is changed.
    assert kept.mean() > 0.1
    assert np.abs(after - before).max() > 0.05


@pytest.mark.parametrize("stops", [0.5, 1.0, 2.0])
def test_the_highlights_roll_off_smoothly_keep_their_colour_and_white_stays_white(stops):
    # Fault 7 of "Faults seen by a second model": at +2 stops the highlights went to flat white with coloured
    # edges, where one channel was cut at 1 and the others were not.
    before, out = linear(CHART), run(CHART, stops)
    after = linear(out)
    assert out.min() >= 0.0 and out.max() <= 1.0
    over = (before * 2.0**stops).max(axis=-1) > 1.0
    assert over.mean() > 0.05, "the test is only worth something if much of the chart would pass white"
    # Each pixel keeps the ratio between its channels, where it would have passed white too.
    lit = before.max(axis=-1) > 1e-6
    ratio_before = before[lit] / before[lit].max(axis=-1, keepdims=True)
    ratio_after = after[lit] / after[lit].max(axis=-1, keepdims=True)
    assert np.abs(ratio_after - ratio_before).max() < 1e-6
    # No pixel that was not white is pushed to white, and white stays within a level of white.
    white = (before == 1.0).all(axis=-1)
    assert white.any() and (after[~white].max(axis=-1) < 1.0).all()
    assert (out[white] > 1.0 - 0.5 / 255).all()
    # Along a grey ramp the light keeps rising: no flat run of white.
    ramp = np.repeat(np.linspace(0.0, 1.0, 256)[None, :, None], 3, axis=2)
    rising = np.diff(linear(run(ramp, stops))[0, :, 0])
    assert (rising > 0.0).all()


@pytest.mark.parametrize("stops", STOPS)
def test_nothing_leaves_zero_to_one_at_any_stops_or_moment(stops):
    for seconds in (0.0, 0.7, 2.0, 3.3):
        out = run(CHART, stops, swell=1.0, seconds=seconds)
        assert out.min() >= 0.0 and out.max() <= 1.0


@pytest.mark.parametrize("stops", STOPS)
def test_the_ratio_between_a_pixels_channels_is_kept_where_no_channel_reached_white(stops):
    before, after = linear(CHART), linear(run(CHART, stops))
    kept = (before * 2.0**stops < 1.0).all(axis=-1) & (before.min(axis=-1) > 1e-6)
    assert kept.sum() > 1000
    assert np.allclose(after[kept][:, 0] / after[kept][:, 1], before[kept][:, 0] / before[kept][:, 1], rtol=1e-6)
    assert np.allclose(after[kept][:, 2] / after[kept][:, 1], before[kept][:, 2] / before[kept][:, 1], rtol=1e-6)


def test_with_stops_at_zero_the_frame_comes_back_as_the_input_itself():
    frame = synth.scene().astype(np.float64) / 255.0
    assert run(frame, 0.0, swell=1.0, seconds=2.0) is frame


def change(seconds, swell, period=4.0, stops=-2.0):
    """How much of the change shows at this moment, as a share of `stops`, worked out from the picture alone:
    the log of the grey's light, over the stops."""
    grey = np.full((2, 2, 3), 0.1)
    out = run(grey, stops, swell=swell, period=period, seconds=seconds)
    return np.log2(linear(out)[0, 0, 0] / linear(grey)[0, 0, 0]) / stops


def test_a_full_swell_goes_from_nothing_to_all_of_the_change_and_back_in_one_period():
    fps = 24.0
    frames = {s: run(CHART, 1.0, swell=1.0, period=4.0, seconds=s * 1.0, fps=fps) for s in (0, 1, 2, 3, 4)}
    assert np.allclose(linear(frames[0]), linear(CHART), atol=1e-9)
    assert np.allclose(linear(frames[4]), linear(CHART), atol=1e-9)
    # The frame at 2 seconds has the whole change: what a steady change of the same stops gives.
    assert np.allclose(frames[2], run(CHART, 1.0), atol=1e-12)
    # At 1 second and at 3 seconds the level is half.
    half = run(CHART, 0.5)
    assert np.allclose(frames[1], half, atol=1e-12)
    assert np.allclose(frames[3], half, atol=1e-12)
    # The test is only worth something if the change is there to be told from the input.
    assert np.abs(linear(frames[2]) - linear(CHART)).max() > 0.1
    assert np.abs(linear(frames[1]) - linear(CHART)).max() > 0.05


def test_the_level_at_each_moment_is_what_the_formula_says():
    assert change(0.0, 1.0) == pytest.approx(0.0, abs=1e-9)
    assert change(1.0, 1.0) == pytest.approx(0.5, abs=1e-9)
    assert change(2.0, 1.0) == pytest.approx(1.0, abs=1e-9)
    assert change(4.0, 1.0) == pytest.approx(0.0, abs=1e-9)
    assert change(1.0, 1.0, period=8.0) == pytest.approx(0.5 - 0.5 * np.cos(np.pi / 4), abs=1e-9)


def test_a_half_swell_has_half_the_change_at_zero_seconds_and_all_of_it_at_half_a_period():
    assert change(0.0, 0.5) == pytest.approx(0.5, abs=1e-9)
    assert change(2.0, 0.5) == pytest.approx(1.0, abs=1e-9)
    assert change(0.0, 0.0) == pytest.approx(1.0, abs=1e-9)
    assert change(1.3, 0.0) == pytest.approx(1.0, abs=1e-9)


def test_a_still_picture_is_at_zero_seconds_so_a_full_swell_leaves_it_as_it_is():
    frame = synth.scene().astype(np.float64) / 255.0
    assert np.allclose(linear(run(frame, 2.0, swell=1.0)), linear(frame), atol=1e-9)


@pytest.mark.parametrize("seconds", [1.0, 2.0, 3.5])
def test_the_same_clip_at_12_and_at_48_frames_a_second_gives_the_same_picture_at_the_same_second(seconds):
    picture = synth.scene()
    profile = {"stops": 1.5, "swell": 1.0, "period": 4.0, "warmth": 0.0, "spare": 0.0}
    pictures = {}
    for fps in (12.0, 48.0):
        instance = make(EFFECT, picture.shape[1], picture.shape[0], fps=fps)
        index = round(seconds * fps)
        pictures[fps] = instance.apply(picture / 255.0, profile, FrameInfo(index, index / fps))
    assert np.array_equal(pictures[12.0], pictures[48.0])
    assert np.abs(pictures[12.0] - picture / 255.0).max() > 0.05


def _swings(series, threshold=0.1):
    """The positions in a series of the swings in it: a swing is a rise or fall of the threshold or more with its
    darker end under 0.8. (The count follows tests/test_visual_noise.py.)"""
    found, direction, pivot, high, low = [], 0, series[0], series[0], series[0]
    for position, value in enumerate(series):
        if direction == 0:
            high, low = max(high, value), min(low, value)
            if value - low >= threshold and low < 0.8:
                direction, pivot = 1, value
                found.append(position)
            elif high - value >= threshold and value < 0.8:
                direction, pivot = -1, value
                found.append(position)
        elif direction == 1:
            if value > pivot:
                pivot = value
            elif pivot - value >= threshold and value < 0.8:
                direction, pivot = -1, value
                found.append(position)
        else:
            if value < pivot:
                pivot = value
            elif value - pivot >= threshold and pivot < 0.8:
                direction, pivot = 1, value
                found.append(position)
    return found


def _flashes(series, fps):
    """Two swings make a flash. Returns the number of flashes and the most that any one-second stretch holds
    (a flash is counted at the frame where its second swing happens)."""
    swings = _swings(series)
    at = [swings[i] for i in range(1, len(swings), 2)]
    most = max((sum(1 for t in at if start <= t < start + fps) for start in range(len(series))), default=0)
    return len(at), most


# Measured on 2026-12-01 at the top of every range (swell 1, period 2, 24 frames a second, 6 seconds). Each
# row is (grey, stops): the swings the mean luminance makes, the flashes they come to, and the most flashes in
# any one-second stretch. A rise and a fall is one flash in two seconds, so 3 in 6 seconds. Only a swing of 0.1
# or more counts at all, which is why the darkest grey counts none.
COUNTED = {
    (0.2, 2.0): (0, 0, 0),  # its swing is 0.099, a hair under the 0.1 that counts
    (0.5, 2.0): (6, 3, 1),
    (0.8, 2.0): (6, 3, 1),
    (0.2, -3.0): (0, 0, 0),  # its swing is 0.03
    (0.5, -3.0): (6, 3, 1),
    (0.8, -3.0): (6, 3, 1),
}


def test_the_flash_count_is_not_blind_to_a_fast_swell():
    # The count must be able to see a flash: at a period of 0.2 seconds the same series flashes many times.
    fps = 24.0
    frame = np.full((8, 8, 3), 0.5)
    instance = make(EFFECT, 8, 8, fps=fps)
    values = {"stops": 2.0, "swell": 1.0, "period": 0.2, "warmth": 0.0, "spare": 0.0}
    series = [
        (srgb_to_linear(instance.apply(frame, values, FrameInfo(i, i / fps))) @ LUMINANCE).mean() for i in range(int(fps * 6))
    ]
    assert _flashes(series, fps)[1] > 1


def test_the_shortest_period_is_two_seconds_and_the_effect_is_not_marked_as_flashing():
    # The effect's reason for leaving `flicker` False is that no pixel can rise and fall more than once in 2 s.
    assert PARAMS["period"].low == 2.0
    assert EFFECT.flicker is False


# ---- the colour of the light (DR-08) ----


@pytest.mark.parametrize("warmth", [-1.0, -0.4, 0.3, 1.0])
def test_warmth_lights_a_grey_warmer_or_cooler_and_keeps_its_luminance(warmth):
    greys = np.repeat(np.linspace(0.05, 0.6, 12)[:, None, None], 3, axis=-1).repeat(4, axis=1)
    before, after = linear(greys), linear(run(greys, 0.0, warmth=warmth))
    assert np.allclose(after @ LUMINANCE, before @ LUMINANCE, atol=1e-9), "a grey's luminance changed"
    red, green, blue = after[..., 0], after[..., 1], after[..., 2]
    if warmth > 0:
        assert (red > green).all() and (green > blue).all(), "warm light is not more red and less blue"
    else:
        assert (blue > green).all() and (green > red).all(), "cool light is not more blue and less red"
    # The red and blue gains are 1 + 0.25 w and 1 - 0.35 w, for a grey well below white.
    assert np.allclose(red / before[..., 0], 1 + 0.25 * warmth, atol=1e-9)
    assert np.allclose(blue / before[..., 2], 1 - 0.35 * warmth, atol=1e-9)


@pytest.mark.parametrize("stops", [0.0, 1.0])
def test_warm_light_rolls_off_below_white_and_each_pixel_keeps_the_ratio_of_its_channels_to_the_light(stops):
    # Red's gain passes 1 at any warmth above 0, so white would be cut on one channel: it rolls off instead.
    gains = np.array([1.25, (1 - LUMINANCE[0] * 1.25 - LUMINANCE[2] * 0.65) / LUMINANCE[1], 0.65]) * 2.0**stops
    before, out = linear(CHART), run(CHART, stops, warmth=1.0)
    after = linear(out)
    assert out.max() <= 1.0 and out.min() >= 0.0
    lit = (before > 1e-6).all(axis=-1)
    share = after[lit] / (before[lit] * gains)
    assert np.abs(share - share[:, :1]).max() < 1e-9, "a pixel's channels were scaled unevenly"
    white = (before == 1.0).all(axis=-1)
    assert white.any() and (after[white].max(axis=-1) < 1.0).all()


def test_warmth_swells_with_the_change_and_is_nothing_where_the_swell_has_not_begun():
    assert np.allclose(run(CHART, 0.0, swell=1.0, seconds=0.0, warmth=0.8), CHART, atol=1e-12)
    half = linear(run(CHART, 0.0, swell=1.0, period=4.0, seconds=1.0, warmth=0.8))
    whole = linear(run(CHART, 0.0, warmth=0.4))
    assert np.allclose(half, whole, atol=1e-12), "at half the swell the warmth is not half"


def test_at_a_warmth_of_0_the_light_is_as_it_was_to_the_last_bit():
    for stops in STOPS:
        assert np.array_equal(run(CHART, stops, warmth=0.0), run(CHART, stops))


# ---- the bright places spared (FX-108) ----


@pytest.mark.parametrize("stops", [0.5, 1.0, 2.0])
@pytest.mark.parametrize("spare", [0.0, 0.5, 1.0])
def test_a_brighter_place_never_comes_out_darker_than_a_darker_one(spare, stops):
    # Greys and three hues, each from black to its brightest with the ratio between its channels kept in linear light.
    hues = np.array([[1.0, 1.0, 1.0], [1.0, 0.4, 0.1], [0.2, 1.0, 0.5], [0.3, 0.6, 1.0]])
    light = np.linspace(0.0, 1.0, 1024)[None, :, None] * hues[:, None, :]
    out = linear(run(linear_to_srgb(light), stops, spare=spare))
    assert np.diff(out, axis=1).min() >= -1e-12, (spare, stops)


@pytest.mark.parametrize("stops", [0.5, 2.0])
@pytest.mark.parametrize("spare", [0.5, 1.0])
def test_the_gain_falls_with_the_places_own_light_and_the_dark_keeps_all_of_it(spare, stops):
    gain = 2.0**stops
    greys = np.repeat(np.linspace(0.001, 0.999, 400)[None, :, None], 3, axis=2)
    before, after = linear(greys)[..., 0], linear(run(greys, stops, spare=spare))[..., 0]
    wanted = before * ((1 - spare) * gain + spare * gain / (1 + (gain - 1) * before))
    below = wanted <= 1 / np.sqrt(gain)  # under the knee of the roll-off
    assert below.sum() > 100
    assert np.allclose(after[below], wanted[below], atol=1e-9)
    assert after[0, 0] / before[0, 0] == pytest.approx(gain, rel=0.001), "the dark is not lifted in full"
    # The light is the largest channel's: a pure blue is spared as much as a grey of the same blue, though it is darker.
    blue = np.zeros((1, 1, 3))
    blue[..., 2] = 0.7
    assert np.allclose(run(blue, stops, spare=spare)[..., 2], run(np.full((1, 1, 3), 0.7), stops, spare=spare)[..., 2], atol=1e-12)


def test_dimming_is_not_spared_and_a_spare_of_0_is_as_before_to_the_last_bit():
    for stops in (-3.0, -1.0, 0.0):
        for warmth in (0.0, 0.5):
            assert np.array_equal(run(CHART, stops, warmth=warmth, spare=1.0), run(CHART, stops, warmth=warmth)), (stops, warmth)
    before = shoulder(linear(CHART), 2.0**0.5)  # the whole effect until FX-108
    assert np.array_equal(run(CHART, 0.5, spare=0.0), np.clip(linear_to_srgb(before), 0.0, 1.0))
    assert np.abs(run(CHART, 0.5, spare=0.5) - run(CHART, 0.5)).max() * 255 > 2
