"""Stepped copies: the numbers behind its one-line summary."""

import json
import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.stepped_copies import copy_count, place_weight
from sensorium.profile import load_profile
from sensorium.render import render

EFFECT = get_effect("stepped-copies")


def copied(frame, reach=0.1, copies=4.0, angle=0.0, solidity=0.4, fade=0.0, place=0.0):
    height, width = frame.shape[:2]
    values = {"reach": reach, "copies": copies, "angle": angle, "solidity": solidity, "fade": fade, "place": place}
    return make(EFFECT, width, height).apply(frame, values, INFO)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def one_pixel(height=200, width=400, x=200, y=100):
    frame = np.zeros((height, width, 3))
    frame[y, x] = 1.0
    return frame, x, y


def light_near(out, centre, radius=2.0):
    """The light and its centre in the pixels within `radius` of `centre` (x, y), from the green channel in linear
    light, and the light in all the other pixels."""
    light = srgb_to_linear(out)[..., 1]
    ys, xs = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    near = np.hypot(xs - centre[0], ys - centre[1]) <= radius
    total = light[near].sum()
    where = np.array([(light * xs)[near].sum() / total, (light * ys)[near].sum() / total]) if total > 0 else None
    return total, where, light[~near].sum()


def copy_spots(out, x0, y0, angle, n, reach, height):
    """The light and centre of each of the `n` copies of a white pixel at (x0, y0), looked for where they should
    lie, and the light that lies anywhere else (the picture's own dot counts as the 0th spot)."""
    direction = np.array([math.cos(math.radians(angle)), math.sin(math.radians(angle))])
    found = []
    elsewhere = srgb_to_linear(out)[..., 1].sum()
    for k in range(n + 1):
        want = np.array([x0, y0]) + direction * k / n * reach * height
        total, where, _ = light_near(out, want)
        found.append((total, where, want))
        elsewhere -= total
    return found, elsewhere


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
def test_four_copies_of_a_dot_lie_at_quarters_of_the_reach_along_the_angle_and_nowhere_else(angle):
    # A frame wider than it is tall, so that a reach set from the width instead of the height would show.
    frame, x0, y0 = one_pixel()
    reach = 0.1
    found, elsewhere = copy_spots(copied(frame, reach=reach, angle=angle), x0, y0, angle, 4, reach, 200)
    for k, (total, where, want) in enumerate(found):
        assert total > 0.05, (k, total)
        assert np.linalg.norm(where - want) <= 1e-6, (k, where, want)
    assert abs(elsewhere) < 1e-12, elsewhere


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0, -150.0])
def test_a_step_of_the_angle_goes_the_way_double_vision_counts_it(angle):
    frame, x0, y0 = one_pixel()
    found, _ = copy_spots(copied(frame, copies=1.0, angle=angle), x0, y0, angle, 1, 0.1, 200)
    assert np.linalg.norm(found[1][1] - np.array([x0 + 20 * math.cos(math.radians(angle)), y0 + 20 * math.sin(math.radians(angle))])) <= 1e-6


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
@pytest.mark.parametrize("fade", [0.0, 0.5, 0.8])
def test_the_picture_keeps_what_the_copies_do_not_take_and_the_copies_share_the_rest_by_fade(angle, fade):
    frame, x0, y0 = one_pixel()
    solidity, n = 0.4, 4
    found, _ = copy_spots(copied(frame, angle=angle, solidity=solidity, fade=fade), x0, y0, angle, n, 0.1, 200)
    assert abs(found[0][0] - (1 - solidity)) < 1e-9, found[0][0]
    weights = np.array([(1 - fade) ** k for k in range(n)])
    weights = solidity * weights / weights.sum()
    for k in range(1, n + 1):
        assert abs(found[k][0] - weights[k - 1]) < 1e-9, (k, found[k][0], weights[k - 1])
    assert abs(sum(total for total, _, _ in found) - 1.0) < 1e-9


def test_at_a_fade_of_one_there_is_one_copy():
    frame, x0, y0 = one_pixel()
    found, elsewhere = copy_spots(copied(frame, fade=1.0), x0, y0, 0.0, 4, 0.1, 200)
    # The first copy is a quarter of the reach out and carries all of the solidity.
    assert abs(found[1][0] - 0.4) < 1e-9
    for k in (2, 3, 4):
        assert found[k][0] < 1e-12, (k, found[k][0])
    assert abs(elsewhere) < 1e-12


@pytest.mark.parametrize("angle", [0.0, 90.0, 30.0])
@pytest.mark.parametrize("fade", [0.0, 0.5])
def test_the_light_of_the_frame_is_kept_when_no_read_is_mirrored(angle, fade):
    rng = np.random.default_rng(5)
    frame = np.zeros((120, 200, 3))
    frame[50:70, 90:110] = rng.random((20, 20, 3))
    for reach in (0.05, 0.1):
        out = copied(frame, reach=reach, angle=angle, fade=fade)
        before = srgb_to_linear(frame).sum()
        after = srgb_to_linear(out).sum()
        assert abs(after - before) <= 1e-6 * before, (reach, before, after)
        assert not np.allclose(out, frame, atol=1e-3), "nothing was copied"


def test_the_count_of_copies_is_the_nearest_whole_number():
    frame = floats(synth.scene())
    for low, high in ((3.4, 3.0), (3.6, 4.0), (2.5, 3.0), (1.0, 1.0), (5.99, 6.0)):
        assert np.array_equal(copied(frame, copies=low), copied(frame, copies=high)), (low, high)
    assert not np.array_equal(copied(frame, copies=3.4), copied(frame, copies=3.6))
    assert [copy_count(c) for c in (1.0, 1.49, 1.5, 3.4, 3.6, 6.0)] == [1, 1, 2, 3, 4, 6]


def true_weight(height, width, place):
    """The place weight, written out again from the order's words, one pixel at a time."""
    out = np.empty((height, width))
    for y in range(height):
        for x in range(width):
            m = min(1 - abs(2 * x / (width - 1) - 1), 1 - abs(2 * y / (height - 1) - 1))
            u = m * m * (3 - 2 * m)
            out[y, x] = 1 - place * (1 - u) if place >= 0 else 1 + place * u
    return out


@pytest.mark.parametrize("place", [-1.0, -0.5, 0.0, 0.3, 1.0])
def test_the_place_weight_is_one_at_the_centre_and_falls_to_one_minus_place_on_every_edge(place):
    weight = place_weight(41, 61, place)
    assert np.array_equal(weight, true_weight(41, 61, place)) or np.allclose(weight, true_weight(41, 61, place), atol=1e-15, rtol=0)
    centre, edge_middle, corner = weight[20, 30], weight[0, 30], weight[0, 0]
    edge_value = 1 - place if place >= 0 else 1.0
    centre_value = 1.0 if place >= 0 else 1 + place
    assert centre == centre_value and edge_middle == edge_value and corner == edge_value, (centre, edge_middle, corner)
    assert weight[20, 0] == edge_value and weight[40, 60] == edge_value and weight[40, 30] == edge_value
    # Halfway to the centre m is 0.5, so u is 0.5.
    half = weight[10, 30]
    assert half == (1 - place * 0.5 if place >= 0 else 1 + place * 0.5), half


@pytest.mark.parametrize("place", [1.0, -1.0, 0.3, -0.6])
def test_the_copies_at_a_pixel_are_the_copies_without_place_times_the_place_weight(place):
    rng = np.random.default_rng(2)
    frame = rng.random((41, 61, 3))
    base = srgb_to_linear(frame)
    without = srgb_to_linear(copied(frame, reach=0.2, angle=30.0, fade=0.3, place=0.0)) - base
    with_place = srgb_to_linear(copied(frame, reach=0.2, angle=30.0, fade=0.3, place=place)) - base
    weight = true_weight(41, 61, place)[..., None]
    assert np.allclose(with_place, weight * without, atol=1e-12, rtol=0)
    assert np.abs(without).max() > 0.05


def test_with_place_one_a_dot_in_the_middle_gets_its_copies_and_a_dot_at_an_edge_gets_none():
    # An odd frame, so that the centre is a pixel. The copies of the dot at the middle are 1 to 4 pixels away,
    # where the weight is within 0.002 of 1.
    frame, x0, y0 = one_pixel(height=201, width=401, x=200, y=100)
    reach = 4.0 / 201
    with_place = copied(frame, reach=reach, place=1.0)
    without = copied(frame, reach=reach, place=0.0)
    found, _ = copy_spots(with_place, x0, y0, 0.0, 4, reach, 201)
    found0, _ = copy_spots(without, x0, y0, 0.0, 4, reach, 201)
    for k in range(1, 5):
        assert found[k][0] > 0.099 * (1 - 0.003) and abs(found[k][0] - found0[k][0]) < 0.0003, (k, found[k][0], found0[k][0])
    # At the middle of the left edge, with the copies stepping straight down the edge, every pixel they reach
    # has the weight 0, so the edge column comes back with its own values exactly. (The sine of 90 degrees is
    # not exactly 1 and the cosine not exactly 0, so the read leaks a millionth of a millionth into the next column.)
    frame, x0, y0 = one_pixel(height=201, width=401, x=0, y=100)
    out = copied(frame, reach=0.2, angle=90.0, place=1.0)
    assert np.array_equal(out[:, 0], frame[:, 0])
    assert np.allclose(out, frame, atol=1e-12, rtol=0)
    # The same dot with copies everywhere has them.
    assert not np.array_equal(copied(frame, reach=0.2, angle=90.0, place=0.0), frame)
    assert out[100, 0, 1] == 1.0, "the dot itself keeps its value"


def test_with_place_minus_one_the_reverse_holds():
    # The centre pixel and the dot's own place keep their values exactly where the weight is 0.
    frame, x0, y0 = one_pixel(height=201, width=401, x=200, y=100)
    out = copied(frame, reach=4.0 / 201, angle=90.0, place=-1.0)
    assert out[100, 200, 1] == 1.0, "the dot at the centre is where the weight is 0, so it keeps its value"
    # Copies of the dot step down 1 to 4 pixels from the centre, where the weight is under 0.005, so each carries
    # under 0.0005 of the light, where without place it carries 0.1.
    assert srgb_to_linear(out)[..., 1][101:105, 200].max() < 0.0005
    assert copied(frame, reach=4.0 / 201, angle=90.0, place=0.0)[101:105, 200].min() > 0.3
    # A dot at an edge's middle with copies stepping down the edge gets them at full strength.
    frame, x0, y0 = one_pixel(height=201, width=401, x=0, y=20)
    reach = 0.1
    found, elsewhere = copy_spots(copied(frame, reach=reach, angle=90.0, place=-1.0), x0, y0, 90.0, 4, reach, 201)
    for k in range(1, 5):
        assert abs(found[k][0] - 0.1) < 1e-9, (k, found[k][0])
    assert abs(found[0][0] - 0.6) < 1e-9


def test_pixels_where_the_place_weight_is_zero_keep_the_inputs_own_numbers_exactly():
    rng = np.random.default_rng(8)
    frame = rng.random((41, 61, 3))
    out = copied(frame, reach=0.1, place=1.0)
    ring = np.ones(frame.shape[:2], bool)
    ring[1:-1, 1:-1] = False
    assert np.array_equal(out[ring], frame[ring])
    assert not np.array_equal(out[~ring], frame[~ring])
    out = copied(frame, reach=0.1, place=-1.0)
    assert np.array_equal(out[20, 30], frame[20, 30])


def test_a_flat_frame_stays_flat_at_any_setting():
    for grey in (0.0, 0.2, 0.5, 1.0):
        frame = np.full((50, 70, 3), grey)
        for reach in (0.001, 0.07, 0.2):
            for copies in (1.0, 3.6, 6.0):
                for angle in (-180.0, -30.0, 0.0, 45.0, 90.0):
                    for solidity, fade, place in ((0.8, 0.0, 0.0), (0.4, 0.5, 1.0), (0.8, 1.0, -1.0), (0.3, 0.2, 0.4)):
                        out = copied(frame, reach, copies, angle, solidity, fade, place)
                        assert np.allclose(out, frame, atol=1e-6, rtol=0), (grey, reach, copies, angle, solidity, fade, place)


def test_a_reach_of_zero_gives_the_frame_itself():
    frame = floats(synth.scene())
    assert copied(frame, reach=0.0, angle=30.0) is frame


def test_it_does_not_flash_by_itself():
    assert EFFECT.flicker is False


def crossings(row, level):
    """Where, to a fraction of a pixel, a line of light crosses `level`, rising and falling."""
    found = []
    for i in range(len(row) - 1):
        a, b = row[i], row[i + 1]
        if (a - level) * (b - level) < 0:
            found.append(i + (level - a) / (b - a))
    return found


def disc_frame(width, height, radius):
    """A white disc of `radius` (a part of the height) on black, with a one-pixel anti-aliased edge."""
    y, x = np.mgrid[0:height, 0:width]
    distance = np.hypot(x - (width - 1) / 2, y - (height - 1) / 2)
    return np.repeat(np.clip(radius * height - distance + 0.5, 0.0, 1.0)[..., None], 3, axis=2)


@pytest.mark.parametrize("angle", [0.0, 90.0])
def test_the_same_reach_looks_the_same_at_two_sizes(angle):
    # Copies 0.0667 of the height apart, a disc 0.06 across, so that the four discs are told apart.
    small = copied(disc_frame(320, 180, 0.03), reach=0.2, copies=3.0, angle=angle, fade=0.0)
    large = copied(disc_frame(640, 360, 0.03), reach=0.2, copies=3.0, angle=angle, fade=0.0)
    along = (lambda a: a[90]) if angle == 0.0 else (lambda a: a[:, 160])
    # The disc stands in the middle of the frame and the copies step out from it.
    lines = []
    for out, size in ((small, 180), (large, 360)):
        line = srgb_to_linear(out)[..., 1]
        line = along(line) if size == 180 else (line[180] if angle == 0.0 else line[:, 320])
        lines.append(np.array(crossings(line, 0.02)) / size)
    assert len(lines[0]) == len(lines[1]) == 8, [len(x) for x in lines]
    assert np.abs(lines[0] - lines[1]).max() * 180 <= 1.0, np.abs(lines[0] - lines[1]).max() * 180
    # Without the fraction of the height the two would differ: the same number of pixels at both sizes.
    wrong = copied(disc_frame(640, 360, 0.03), reach=0.2 / 2, copies=3.0, angle=angle, fade=0.0)
    wrong_line = srgb_to_linear(wrong)[..., 1]
    wrong_line = wrong_line[180] if angle == 0.0 else wrong_line[:, 320]
    other = np.array(crossings(wrong_line, 0.02)) / 360
    assert len(other) != 8 or np.abs(lines[0] - other).max() * 180 > 1.0


def test_a_bright_line_at_the_edge_is_not_smeared_into_a_band():
    # Filled by repeating the edge pixel, a copy shifted past the edge would draw a white band from the edge to
    # the shifted line. Filled from a mirror of the picture, a white line at the very edge stays a line.
    frame = np.zeros((60, 120, 3))
    frame[:, 0] = 1.0
    frame[:, -1] = 1.0
    reach = 0.4  # 24 pixels, two copies 12 and 24 pixels out
    right = copied(frame, reach=reach, copies=2.0, angle=0.0, fade=0.0, solidity=0.4)
    assert right[:, 1:11].max() < 1e-9, "the band between the left edge and the first shifted line is not black"
    assert right[:, 13:23].max() < 1e-9
    assert right[:, 12].min() > 0.3 and right[:, 24].min() > 0.3, "the shifted copies of the left line are where they should be"
    left = copied(frame, reach=reach, copies=2.0, angle=180.0, fade=0.0, solidity=0.4)
    assert left[:, -11:-1].max() < 1e-9 and left[:, -23:-13].max() < 1e-9
    assert left[:, -1 - 12].min() > 0.3 and left[:, -1 - 24].min() > 0.3
    # The same for a line along the top edge, stepping straight down.
    top = np.zeros((120, 60, 3))
    top[0] = 1.0
    down = copied(top, reach=0.1, copies=2.0, angle=90.0, fade=0.0, solidity=0.4)
    assert down[1:5].max() < 1e-9 and down[7:11].max() < 1e-9
    assert down[6].min() > 0.3 and down[12].min() > 0.3


def test_it_does_not_write_into_its_input():
    frame = floats(synth.scene())
    before = frame.copy()
    copied(frame, place=0.5, angle=30.0)
    assert np.array_equal(frame, before)


# The count below is the helper of tests/test_visual_noise.py, copied from there.
def _flashes_a_second(series, threshold=0.1):
    """Flashes a second in one block's luminance: a swing is a rise or fall of the threshold or more with its
    darker end under 0.8, and two swings make a flash (the limit in WCAG 2.x, 2.3.1, is three a second)."""
    swings, direction, pivot, high, low = 0, 0, series[0], series[0], series[0]
    for value in series:
        if direction == 0:
            high, low = max(high, value), min(low, value)
            if value - low >= threshold and low < 0.8:
                direction, pivot, swings = 1, value, swings + 1
            elif high - value >= threshold and value < 0.8:
                direction, pivot, swings = -1, value, swings + 1
        elif direction == 1:
            if value > pivot:
                pivot = value
            elif pivot - value >= threshold and value < 0.8:
                direction, pivot, swings = -1, value, swings + 1
        else:
            if value < pivot:
                pivot = value
            elif value - pivot >= threshold and pivot < 0.8:
                direction, pivot, swings = 1, value, swings + 1
    return swings / 2


def test_a_wave_on_reach_makes_the_copies_come_and_go_without_flashing(tmp_path):
    # One wave of period 2 on `reach`, from a curve flat at 0 and a depth of the range's whole width: the low half
    # of each swing is cut off at 0, so the copies are out for one second and gone for one.
    path = tmp_path / "burst.json"
    path.write_text(json.dumps({
        "format": 1, "name": "burst", "class": "test", "about": "For this test.",
        "effects": [{
            "effect": "stepped-copies", "standing": "guessed", "source": "Chosen to exercise the effect.",
            "params": {"reach": {"curve": [[0, 0]], "waves": [{"period": 2.0, "depth": [[0, 0], [1, 0.2]]}]},
                       "angle": [[0, 30]]},
        }],
    }), encoding="utf8")
    profile = load_profile(path)
    fps, seconds = 24.0, 6
    inputs = [synth.scene(640, 360)] * int(fps * seconds)
    outputs = list(render(inputs, profile, 1.0, fps=fps))
    assert len(outputs) == len(inputs)
    for index, out in enumerate(outputs):
        t = index / fps
        swing = t % 2.0
        if 1.0 < swing < 2.0:
            assert np.array_equal(out, inputs[index]), f"frame {index} at {t:.3f} s is in the low half"
        elif 0.1 < swing < 0.9:
            assert not np.array_equal(out, inputs[index]), f"frame {index} at {t:.3f} s should show copies"
    height, width = 360, 640
    blocks = []
    for out in outputs:
        luminance = srgb_to_linear(floats(out)) @ LUMINANCE
        blocks.append(luminance.reshape(18, height // 18, 32, width // 32).mean(axis=(1, 3)))
    series = np.stack(blocks).reshape(len(blocks), -1)
    worst = max(_flashes_a_second(series[:, block]) / seconds for block in range(series.shape[1]))
    whole = _flashes_a_second(np.array([b.mean() for b in blocks])) / seconds
    assert worst < 1.0, worst
    assert whole < 1.0, whole
