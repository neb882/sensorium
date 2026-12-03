"""Stepped copies: the numbers behind its one-line summary."""

import json
import math

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.stepped_copies import copy_count, directions, place_weight
from sensorium.flash import swings
from sensorium.profile import load_profile
from sensorium.render import render
from sensorium.effects.nystagmus import span
from sensorium.warp import FEATHER, grid, inside, sample

EFFECT = get_effect("stepped-copies")


def copied(frame, reach=0.1, copies=4.0, angle=0.0, solidity=0.4, fade=0.0, place=0.0, rays=0.0, clear=0.0):
    height, width = frame.shape[:2]
    values = {
        "reach": reach, "copies": copies, "angle": angle, "solidity": solidity, "fade": fade, "place": place,
        "rays": rays, "clear": clear,
    }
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
    # A dot at an edge's middle with copies stepping down the edge gets them at full strength. It stands 25 pixels
    # down, so that the last copy's read at its own place (20.1 pixels up) lies inside the frame (FX-38).
    frame, x0, y0 = one_pixel(height=201, width=401, x=0, y=25)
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
    # the shifted line. Dropped where it reads beyond the frame (FX-38; until then filled from a mirror of the
    # picture), a white line at the very edge stays a line.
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


def _flashes_a_second(series, threshold=0.1):
    """Flashes in one block's luminance, as many as the swings halved (sensorium.flash.swings: a swing is a rise
    or fall of the threshold or more with its darker end under 0.8, and two swings make a flash; the limit in
    WCAG 2.x, 2.3.1, is three a second)."""
    return swings(np.asarray(series, dtype=np.float64), threshold).sum() / 2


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


# Stepped copies along rays from the frame's centre (FX-15).


def outward(height, width):
    """The unit vector from the centre ((width - 1) / 2, (height - 1) / 2) to every pixel, and where a pixel is the
    centre itself."""
    x, y = grid(height, width)
    ex, ey = x - (width - 1) / 2.0, y - (height - 1) / 2.0
    length = np.hypot(ex, ey)
    centre = length < 1e-9
    length = np.where(centre, 1.0, length)
    return ex / length, ey / length, centre


@pytest.mark.parametrize("angle", [0.0, 30.0, 90.0, -135.0, 180.0])
@pytest.mark.parametrize("rays", [0.0, 0.3, 0.5, 1.0])
def test_directions_are_unit_vectors_everywhere(angle, rays):
    for height, width in ((5, 7), (6, 8), (1, 1), (3, 7), (200, 5)):
        vx, vy = directions(height, width, angle, rays)
        assert vx.shape == vy.shape == (height, width)
        assert np.allclose(np.hypot(vx, vy), 1.0, atol=1e-12, rtol=0), (height, width)


@pytest.mark.parametrize("angle", [0.0, 37.0, 90.0, 180.0, -60.0])
def test_at_rays_zero_the_direction_is_the_angle_at_every_pixel(angle):
    for height, width in ((7, 9), (8, 10), (1, 1)):
        vx, vy = directions(height, width, angle, 0.0)
        assert np.allclose(vx, math.cos(math.radians(angle)), atol=1e-12, rtol=0)
        assert np.allclose(vy, math.sin(math.radians(angle)), atol=1e-12, rtol=0)


@pytest.mark.parametrize("shape", [(7, 9), (6, 10), (201, 321), (200, 320)])
def test_at_rays_one_and_angle_zero_the_directions_point_from_the_centre_to_the_pixel(shape):
    height, width = shape
    vx, vy = directions(height, width, 0.0, 1.0)
    ex, ey, centre = outward(height, width)
    assert np.allclose(vx[~centre], ex[~centre], atol=1e-12, rtol=0)
    assert np.allclose(vy[~centre], ey[~centre], atol=1e-12, rtol=0)
    # A frame with odd sides has one centre pixel, where the direction is the angle's own (to the right).
    assert centre.sum() == (1 if height % 2 and width % 2 else 0)
    assert np.all(vx[centre] == 1.0) and np.all(vy[centre] == 0.0)


def test_at_the_centre_pixel_of_a_frame_with_odd_sides_the_direction_is_the_angle():
    for angle in (0.0, 30.0, 90.0, 180.0, -45.0):
        want = (math.cos(math.radians(angle)), math.sin(math.radians(angle)))
        for rays in (0.5, 1.0):
            vx, vy = directions(7, 9, angle, rays)
            assert (vx[3, 4], vy[3, 4]) == want, (angle, rays)


def test_at_rays_one_and_angle_ninety_the_directions_are_the_outward_ones_turned_a_quarter_turn():
    # With y running down, a quarter turn takes "to the right" to "straight down": (x, y) becomes (-y, x).
    for height, width in ((7, 9), (6, 10)):
        vx, vy = directions(height, width, 90.0, 1.0)
        ex, ey, centre = outward(height, width)
        assert np.allclose(vx[~centre], -ey[~centre], atol=1e-12, rtol=0)
        assert np.allclose(vy[~centre], ex[~centre], atol=1e-12, rtol=0)
    # The pixel to the right of the centre steps straight down, and the one below the centre steps to the left.
    vx, vy = directions(7, 9, 90.0, 1.0)
    assert np.allclose((vx[3, 6], vy[3, 6]), (0.0, 1.0), atol=1e-12)
    assert np.allclose((vx[5, 4], vy[5, 4]), (-1.0, 0.0), atol=1e-12)


def test_where_the_two_directions_cancel_the_direction_is_the_angle():
    # At rays 0.5 and angle 180, `o` is minus the outward direction and `a` is straight left. They cancel where `o`
    # is straight right, that is at the pixels straight left of the centre: there `(1 - rays) * a + rays * o` is
    # 0 and the direction is `a`, a unit vector and not a division by nothing. (The order says they cancel at
    # every pixel; that holds only on that half row, and elsewhere the two differ.)
    vx, vy = directions(7, 9, 180.0, 0.5)
    assert np.all(np.isfinite(vx)) and np.all(np.isfinite(vy))
    assert np.allclose(np.hypot(vx, vy), 1.0, atol=1e-12, rtol=0)
    for x in range(0, 4):
        assert (vx[3, x], vy[3, x]) == (-1.0, math.sin(math.pi)), x
    # Elsewhere they do not cancel: the direction lies between the two and is not `a`.
    assert not np.allclose((vx[0, 8], vy[0, 8]), (-1.0, 0.0), atol=1e-3)
    assert not np.allclose((vx[6, 7], vy[6, 7]), (-1.0, 0.0), atol=1e-3)


def dot_frame(dx, dy):
    """A black frame 201 high and 321 wide with one white pixel `dx` right of and `dy` below the centre."""
    frame = np.zeros((201, 321, 3))
    frame[100 + dy, 160 + dx] = 1.0
    return frame


def test_along_rays_a_dot_shows_again_at_quarters_of_the_reach_further_out():
    out = copied(dot_frame(40, 0), reach=40.0 / 201, copies=4.0, angle=0.0, solidity=0.8, fade=0.0, place=0.0, rays=1.0)
    light = srgb_to_linear(out)[..., 1]
    row = light[100]
    spots = [160 + dx for dx in (40, 50, 60, 70, 80)]
    for spot in spots:
        assert abs(row[spot] - 0.2) < 1e-9, (spot - 160, row[spot])
    others = np.ones(321, dtype=bool)
    others[spots] = False
    assert row[others].max() == 0.0, row[others].max()
    # No light further than 2 rows from the centre row, and none 2 rows away above 1e-3.
    assert light[:98].max() == 0.0 and light[103:].max() == 0.0
    assert light[98].max() <= 1e-3 and light[102].max() <= 1e-3
    # The rows beside the centre row hold light beside each copy, more for the further ones (a copy read along
    # rays is stretched sideways as it moves out, so nothing is asserted about its size).
    beside = [light[99, s] + light[101, s] for s in spots[1:]]
    assert all(b > 0.0 for b in beside), beside
    assert beside == sorted(beside) and beside[0] < beside[-1], beside


def test_along_rays_the_same_holds_down_the_centre_column():
    out = copied(dot_frame(0, 40), reach=40.0 / 201, copies=4.0, angle=0.0, solidity=0.8, fade=0.0, place=0.0, rays=1.0)
    light = srgb_to_linear(out)[..., 1]
    column = light[:, 160]
    spots = [100 + dy for dy in (40, 50, 60, 70, 80)]
    for spot in spots:
        assert abs(column[spot] - 0.2) < 1e-9, (spot - 100, column[spot])
    others = np.ones(201, dtype=bool)
    others[spots] = False
    assert column[others].max() == 0.0
    assert light[:, :158].max() == 0.0 and light[:, 163:].max() == 0.0
    assert light[:, 158].max() <= 1e-3 and light[:, 162].max() <= 1e-3
    beside = [light[s, 159] + light[s, 161] for s in spots[1:]]
    assert all(b > 0.0 for b in beside), beside
    assert beside == sorted(beside) and beside[0] < beside[-1], beside


def test_with_the_angle_at_a_half_turn_the_copies_step_in_and_one_lands_on_the_centre_pixel():
    # At angle 180 the direction at the dot's row points left, so the copies lie 30, 20 and 10 to the right of
    # the centre and at the centre pixel itself, where the direction is the angle's own, straight left.
    out = copied(dot_frame(40, 0), reach=40.0 / 201, copies=4.0, angle=180.0, solidity=0.8, fade=0.0, rays=1.0)
    row = srgb_to_linear(out)[100, :, 1]
    spots = [160 + dx for dx in (40, 30, 20, 10, 0)]
    for spot in spots:
        assert abs(row[spot] - 0.2) < 1e-9, (spot - 160, row[spot])
    others = np.ones(321, dtype=bool)
    others[spots] = False
    assert row[others].max() == 0.0, row[others].max()


def test_a_flat_frame_stays_flat_along_rays():
    for grey in (0.0, 0.2, 0.5, 1.0):
        frame = np.full((50, 70, 3), grey)
        for reach in (0.001, 0.07, 0.2):
            for copies in (1.0, 3.6, 8.0):
                for angle in (-180.0, 0.0, 45.0, 90.0):
                    for solidity, fade, place, rays in ((0.8, 0.0, 0.0, 1.0), (0.4, 0.5, 1.0, 0.6), (0.8, 1.0, -1.0, 1.0)):
                        out = copied(frame, reach, copies, angle, solidity, fade, place, rays)
                        assert np.allclose(out, frame, atol=1e-12, rtol=0), (grey, reach, copies, angle, solidity, fade, place, rays)


def todays_copies(frame, reach, copies, angle, solidity, fade, place):
    """The effect as it was before `rays` was added, kept here to compare with, with the frame's edge of FX-38: a
    copy whose read lies beyond the frame drops out, and its light stays with the picture."""
    height, width = frame.shape[:2]
    if reach == 0.0 or solidity == 0.0:
        return frame
    n = copy_count(copies)
    radians = math.radians(angle)
    cos, sin = math.cos(radians), math.sin(radians)
    weights = [(1.0 - fade) ** k for k in range(n)]
    total = sum(weights)
    weights = [w / total for w in weights]
    share = solidity if place == 0.0 else solidity * place_weight(height, width, place)[..., None]
    x, y = grid(height, width)
    linear = srgb_to_linear(frame)
    mixed = np.zeros_like(linear)
    lost = np.zeros(linear.shape[:2])
    feather = max(FEATHER * span(height, width), 1.0)
    for k in range(1, n + 1):
        d = k / n * reach * height
        counts = inside(x - d * cos, y - d * sin, height, width, feather)
        mixed += (weights[k - 1] * counts)[..., None] * sample(linear, x - d * cos, y - d * sin, edge="mirror")
        lost += weights[k - 1] * (1.0 - counts)
    out = np.clip(linear_to_srgb((1.0 - share) * linear + share * (mixed + lost[..., None] * linear)), 0.0, 1.0)
    if place != 0.0:
        out = np.where(share > 0.0, out, frame)
    return out


@pytest.mark.parametrize(
    "setting",
    [
        dict(reach=0.1, copies=4.0, angle=30.0, solidity=0.4, fade=0.5, place=0.0),
        dict(reach=0.17, copies=6.0, angle=-100.0, solidity=0.8, fade=0.0, place=0.7),
        dict(reach=0.05, copies=3.0, angle=77.0, solidity=0.3, fade=0.9, place=-0.6),
    ],
)
def test_at_rays_zero_the_pixels_are_those_of_the_effect_as_it_was(setting):
    frame = np.random.default_rng(5).random((90, 140, 3))
    assert np.array_equal(copied(frame, **setting), todays_copies(frame, **setting))
    assert np.array_equal(copied(frame, rays=0.0, **setting), todays_copies(frame, **setting))
    assert not np.array_equal(copied(frame, rays=0.5, **setting), todays_copies(frame, **setting))


def test_eight_copies_are_made_and_eight_and_four_tenths_is_read_as_eight():
    param = {p.name: p for p in EFFECT.params}["copies"]
    assert param.high == 8.0 and param.default == 4.0
    # 100 high, reach 0.16: the copies step 2 pixels, so eight copies and the picture's dot are nine pixels.
    frame = np.zeros((100, 200, 3))
    frame[50, 100] = 1.0
    out = copied(frame, reach=0.16, copies=8.0, angle=0.0, solidity=0.8, fade=0.0)
    row = srgb_to_linear(out)[50, :, 1]
    spots = [100 + 2 * k for k in range(1, 9)]
    for spot in spots:
        assert abs(row[spot] - 0.1) < 1e-9, (spot, row[spot])
    assert abs(row[100] - 0.2) < 1e-9
    others = np.ones(200, dtype=bool)
    others[[100, *spots]] = False
    assert row[others].max() == 0.0
    assert np.array_equal(out, copied(frame, reach=0.16, copies=8.4, angle=0.0, solidity=0.8, fade=0.0))
    assert not np.array_equal(out, copied(frame, reach=0.16, copies=7.0, angle=0.0, solidity=0.8, fade=0.0))
    # Along rays as well.
    noise = np.random.default_rng(2).random((60, 90, 3))
    assert np.array_equal(copied(noise, copies=8.4, rays=1.0), copied(noise, copies=8.0, rays=1.0))
    assert not np.array_equal(copied(noise, copies=8.0, rays=1.0), copied(noise, copies=7.0, rays=1.0))


def test_a_bright_line_at_the_edge_is_not_smeared_along_rays():
    # Angle 180 turns the rays inward, so a pixel on the centre row reads from further out than itself. A white
    # line down the left edge is read, at the edge pixel itself, at 12 and 24 pixels in. Filled by repeating the
    # edge pixel, every pixel from the line to those would be white too; reads past the edge drop out (FX-38).
    height, width = 61, 121
    frame = np.zeros((height, width, 3))
    frame[:, 0] = 1.0
    out = copied(frame, reach=24.0 / 61, copies=2.0, angle=180.0, fade=0.0, solidity=0.4, rays=1.0)
    row = out[30, :, 1]
    assert row[12] > 0.3 and row[24] > 0.3, (row[12], row[24])
    quiet = np.ones(width, dtype=bool)
    quiet[[0, 12, 24]] = False
    assert row[quiet].max() < 1e-9, row[quiet].max()
    # The same for a line along the top edge, down the centre column.
    top = np.zeros((121, 61, 3))
    top[0] = 1.0
    down = copied(top, reach=24.0 / 121, copies=2.0, angle=180.0, fade=0.0, solidity=0.4, rays=1.0)
    column = down[:, 30, 1]
    assert column[12] > 0.3 and column[24] > 0.3, (column[12], column[24])
    quiet = np.ones(121, dtype=bool)
    quiet[[0, 12, 24]] = False
    assert column[quiet].max() < 1e-9, column[quiet].max()


@pytest.mark.parametrize("shape", [(1, 1), (7, 3), (5, 200)])
def test_small_shapes_come_back_with_their_shape_and_finite_values_along_rays(shape):
    height, width = shape
    frame = np.random.default_rng(1).random((height, width, 3))
    for angle in (0.0, 90.0, 180.0):
        for place in (0.0, 0.5, -0.5):
            out = copied(frame, reach=0.2, copies=8.0, angle=angle, solidity=0.8, fade=0.0, place=place, rays=1.0)
            assert out.shape == frame.shape
            assert np.all(np.isfinite(out))
            assert out.min() >= 0.0 and out.max() <= 1.0


def test_a_wave_on_reach_along_rays_makes_the_copies_come_and_go_without_flashing(tmp_path):
    path = tmp_path / "burst-rays.json"
    path.write_text(json.dumps({
        "format": 1, "name": "burst-rays", "class": "test", "about": "For this test.",
        "effects": [{
            "effect": "stepped-copies", "standing": "guessed", "source": "Chosen to exercise the effect.",
            "params": {"reach": {"curve": [[0, 0]], "waves": [{"period": 2.0, "depth": [[0, 0], [1, 0.2]]}]},
                       "angle": [[0, 30]], "rays": [[0, 1]]},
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


# ---- a clear middle (FX-21) ----

CLEAR_SHAPES = [(90, 140), (140, 90), (120, 120)]


@pytest.mark.parametrize("place", [0.0, 0.5, -0.5])
@pytest.mark.parametrize("rays", [0.0, 1.0])
@pytest.mark.parametrize("shape", CLEAR_SHAPES)
def test_a_clear_middle_keeps_the_input_exactly_near_the_centre_and_is_whole_far_out(shape, rays, place):
    height, width = shape
    frame = np.random.default_rng(3).random((height, width, 3))
    side = min(float(height), 9.0 * width / 16.0)  # the fitted height
    x, y = grid(height, width)
    distance = np.hypot(x - (width - 1) / 2.0, y - (height - 1) / 2.0)
    setting = dict(reach=0.1, copies=4.0, angle=30.0, solidity=0.6, fade=0.3, place=place, rays=rays)
    plain = copied(frame, **setting)
    cleared = copied(frame, clear=0.33, **setting)
    near = distance <= 0.3 * side
    far = distance >= 0.6 * side
    assert near.sum() > 100 and far.sum() > 100
    assert np.array_equal(cleared[near], frame[near]), "a pixel within 0.3 of the fitted height was changed"
    assert not np.array_equal(plain[near], frame[near]), "the copies reach the middle without a clear middle, so the check says little"
    assert np.allclose(cleared[far], plain[far], atol=1e-12, rtol=0), "far from the centre the copies are not as strong as before"
    between = ~near & ~far
    assert not np.array_equal(cleared[between], plain[between]) and not np.array_equal(cleared[between], frame[between])


def test_a_clear_of_zero_is_the_effect_as_it_was_bit_for_bit():
    frame = np.random.default_rng(5).random((90, 140, 3))
    for setting in (
        dict(reach=0.1, copies=4.0, angle=30.0, solidity=0.4, fade=0.5, place=0.0),
        dict(reach=0.17, copies=6.0, angle=-100.0, solidity=0.8, fade=0.0, place=0.7),
    ):
        assert np.array_equal(copied(frame, clear=0.0, **setting), todays_copies(frame, **setting))
        assert not np.array_equal(copied(frame, clear=0.1, **setting), todays_copies(frame, **setting))
