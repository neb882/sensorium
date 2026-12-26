"""Symmetrical texture repetition: the numbers behind its one-line summary."""

import json
import math
from pathlib import Path

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.effects.symmetrical_texture_repetition import (
    S,
    _h,
    cell_on,
    cell_turn,
    cell_weight,
    centres,
    fold,
    fold_count,
    texture_gate,
)
from sensorium.effects.stepped_copies import place_weight
from sensorium.lattice import height as lattice_height

EFFECT = get_effect("symmetrical-texture-repetition")


def settings(**changes):
    values = {p.name: p.default for p in EFFECT.params}
    values.update(changes)
    return values


def mirrored(frame, seed=0, fps=None, info=INFO, **changes):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height, fps=fps, seed=seed).apply(frame, settings(**changes), info)


def floats(picture):
    return picture.astype(np.float64) / 255.0


def noise(height, width, seed=1):
    return np.random.default_rng(seed).random((height, width, 3))


def internals(height, width, seed=0, **changes):
    """The effect's own seed and its cell coordinates, centres and weights at the settings, for the tests that
    look at one cell."""
    values = settings(**changes)
    instance = make(EFFECT, width, height, seed=seed)
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    scale = values["cell"] * height
    u, v = (x - (width - 1) / 2) / scale, (y - (height - 1) / 2) / scale
    cu, cv, i, j, d1, d2 = centres(u, v, instance.seed, values["scatter"])
    weight = cell_weight(d1, d2, cell_on(i, j, instance.seed, values["share"]))
    return instance.seed, u, v, cu, cv, i, j, d1, d2, weight


# The centres


@pytest.mark.parametrize("scatter", [0.0, 0.2, 0.4])
def test_the_nearest_centre_of_nine_is_the_nearest_of_forty_nine(scatter):
    seed = 99
    rng = np.random.default_rng(4)
    u, v = rng.uniform(-30, 30, 10000), rng.uniform(-30, 30, 10000)
    cu, cv, i, j, d1, d2 = centres(u, v, seed, scatter)
    own_i, own_j = np.floor(u).astype(np.int64), np.floor(v / S + 0.5).astype(np.int64)
    found = []
    names = []
    for dj in range(-3, 4):
        for di in range(-3, 4):
            ci, cj = own_i + di, own_j + dj
            pu = ci + 0.5 * (cj % 2) + scatter * lattice_height(ci & 0xFFFFFFFF, cj & 0xFFFFFFFF, 0, seed, 1)
            pv = cj * S + scatter * lattice_height(ci & 0xFFFFFFFF, cj & 0xFFFFFFFF, 0, seed, 2)
            found.append(np.hypot(u - pu, v - pv))
            names.append((ci, cj, pu, pv))
    found = np.stack(found)
    order = np.argsort(found, axis=0)
    first = np.take_along_axis(found, order[:1], axis=0)[0]
    second = np.take_along_axis(found, order[1:2], axis=0)[0]
    pick = lambda k, which: np.take_along_axis(np.stack([n[k] for n in names]), order[:1], axis=0)[0]
    assert np.array_equal(i, pick(0, 0)) and np.array_equal(j, pick(1, 0))
    assert np.allclose(cu, pick(2, 0), atol=1e-12, rtol=0) and np.allclose(cv, pick(3, 0), atol=1e-12, rtol=0)
    assert np.allclose(d1, first, atol=1e-12, rtol=0)
    near = d2 - d1 < 0.35
    assert near.sum() > 1000
    assert np.allclose(d2[near], second[near], atol=1e-12, rtol=0)


def test_the_centres_of_an_unscattered_grid_are_triangular():
    cu, cv, i, j, d1, d2 = centres(np.array([0.0, 0.5, 1.0]), np.array([0.0, S, 0.0]), 5, 0.0)
    assert np.allclose(cu, [0.0, 0.5, 1.0]) and np.allclose(cv, [0.0, S, 0.0])
    assert list(i) == [0, 0, 1] and list(j) == [0, 1, 0]
    assert np.allclose(d1, 0.0) and np.allclose(d2, 1.0)


def test_a_centre_has_the_same_place_whichever_point_finds_it():
    rng = np.random.default_rng(6)
    u, v = rng.uniform(-8, 8, 4000), rng.uniform(-8, 8, 4000)
    cu, cv, i, j, _, _ = centres(u, v, 7, 0.4)
    # Every point that found the centre (i, j) found the very same place.
    key = (i.astype(np.int64) * 1000 + j).astype(np.int64)
    for k in np.unique(key)[:50]:
        pick = key == k
        assert np.ptp(cu[pick]) == 0.0 and np.ptp(cv[pick]) == 0.0


# The fold


@pytest.mark.parametrize("n", [2, 3, 6, 16])
def test_a_fold_keeps_the_distance_and_leaves_the_first_half_wedge_alone(n):
    rng = np.random.default_rng(n)
    count = 3000
    r = rng.uniform(0.01, 3.0, count)
    turn = rng.uniform(0.0, 2 * math.pi, count)
    a = 2 * math.pi / n
    # A point already in the first half wedge: its angle from the turn is between 0 and half a wedge.
    angle = turn + rng.uniform(0.0, a / 2, count)
    du, dv = r * np.cos(angle), r * np.sin(angle)
    ru, rv = fold(du, dv, turn, n)
    assert np.allclose(ru, du, atol=1e-12, rtol=0) and np.allclose(rv, dv, atol=1e-12, rtol=0)
    # A point anywhere keeps its distance.
    anywhere = rng.uniform(-math.pi, math.pi, count)
    ru, rv = fold(r * np.cos(anywhere), r * np.sin(anywhere), turn, n)
    assert np.allclose(np.hypot(ru, rv), r, atol=1e-12, rtol=0)
    # And lands in the first half wedge.
    landed = np.mod(np.arctan2(rv, ru) - turn, 2 * math.pi)
    assert np.all((landed <= a / 2 + 1e-9) | (landed >= 2 * math.pi - 1e-9))


@pytest.mark.parametrize("n", [2, 3, 6, 16])
def test_a_fold_gives_one_result_for_a_point_its_mirror_image_and_its_turns(n):
    rng = np.random.default_rng(10 + n)
    count = 3000
    r = rng.uniform(0.01, 3.0, count)
    turn = rng.uniform(0.0, 2 * math.pi, count)
    angle = rng.uniform(-math.pi, math.pi, count)
    a = 2 * math.pi / n
    base = fold(r * np.cos(angle), r * np.sin(angle), turn, n)
    # The mirror image in the cell's mirror line, the line through the centre at the angle `turn`.
    image = 2 * turn - angle
    flipped = fold(r * np.cos(image), r * np.sin(image), turn, n)
    assert np.allclose(base[0], flipped[0], atol=1e-12, rtol=0) and np.allclose(base[1], flipped[1], atol=1e-12, rtol=0)
    # A turn by one whole wedge, either way.
    for step in (a, -a, 3 * a):
        moved = fold(r * np.cos(angle + step), r * np.sin(angle + step), turn, n)
        assert np.allclose(base[0], moved[0], atol=1e-9, rtol=0) and np.allclose(base[1], moved[1], atol=1e-9, rtol=0)
    # Without the mirroring a turn by a wedge's half would give a different point.
    half = fold(r * np.cos(angle + a / 2), r * np.sin(angle + a / 2), turn, n)
    assert not np.allclose(base[0], half[0], atol=1e-3, rtol=0)


def test_the_count_of_folds_is_the_nearest_whole_number():
    assert [fold_count(f) for f in (2.0, 2.49, 2.5, 5.6, 16.0)] == [2, 2, 3, 6, 16]
    frame = noise(60, 100)
    for low, high in ((5.6, 6.0), (2.4, 2.0), (7.5, 8.0)):
        assert np.array_equal(mirrored(frame, folds=low, solidity=1.0), mirrored(frame, folds=high, solidity=1.0))
    assert not np.array_equal(mirrored(frame, folds=5.4, solidity=1.0), mirrored(frame, folds=5.6, solidity=1.0))


# The cells


@pytest.mark.parametrize("shape", [(181, 321), (321, 181)])
def test_two_folds_without_spin_or_scatter_read_the_picture_at_its_own_distances_from_the_centre(shape):
    height, width = shape
    frame = noise(height, width, seed=3)
    changes = dict(folds=2.0, spin=0.0, scatter=0.0, share=1.0, texture=0.0, outward=0.0, solidity=1.0, cell=0.6)
    out = mirrored(frame, **changes)
    seed, u, v, cu, cv, i, j, d1, d2, weight = internals(height, width, **changes)
    inside = (i == 0) & (j == 0) & (weight == 1.0)
    # The centre pixel is the frame's centre, and this cell reaches 1 in its middle.
    assert inside.sum() > 1000, inside.sum()
    cy, cx = (height - 1) // 2, (width - 1) // 2
    ys, xs = np.nonzero(inside)
    want = srgb_to_linear(frame)[cy + np.abs(ys - cy), cx + np.abs(xs - cx)]
    got = srgb_to_linear(out)[ys, xs]
    assert np.abs(got - want).max() < 1e-9, np.abs(got - want).max()
    # The picture is changed there: the mirror is not the identity.
    assert np.abs(srgb_to_linear(frame)[ys, xs] - want).max() > 0.1


def test_cells_that_are_off_and_the_lines_between_cells_keep_the_input_exactly():
    frame = noise(85, 85, seed=5)
    changes = dict(share=0.5, texture=0.0, solidity=1.0, scatter=0.0, cell=0.4)
    out = mirrored(frame, **changes)
    seed, u, v, cu, cv, i, j, d1, d2, weight = internals(85, 85, **changes)
    on = cell_on(i, j, seed, 0.5) == 1.0
    assert 0.2 < on.mean() < 0.8
    assert np.array_equal(out[~on], frame[~on])
    assert np.any(out[on] != frame[on])
    # The line between two cells of an unscattered grid: on the row of the centre, half way along.
    line = np.abs(d2 - d1) < 1e-6
    assert line.sum() >= 3, line.sum()
    assert np.array_equal(out[line], frame[line])
    # With every cell on, the lines between cells still keep the input exactly.
    every = mirrored(frame, **{**changes, "share": 1.0})
    assert np.array_equal(every[line], frame[line])
    assert np.any(every != frame)


def test_the_cell_weight_is_zero_on_a_line_and_in_a_cell_that_is_off_and_one_away_from_the_lines():
    d1 = np.array([0.3, 0.3, 0.3, 0.3, 0.3])
    d2 = np.array([0.3, 0.3 + 1e-7, 0.3 + 1e-3, 0.3 + 0.35, 0.3 + 5.0])
    on = np.ones(5)
    assert list(cell_weight(d1, d2, on)[:2]) == [0.0, 0.0]
    weight = cell_weight(d1, d2, on)
    assert 0.0 < weight[2] < 1e-4 and weight[3] == 1.0 and weight[4] == 1.0
    assert np.array_equal(cell_weight(d1, d2, np.zeros(5)), np.zeros(5))
    q = 0.1 / 0.35
    assert abs(cell_weight(np.array([0.2]), np.array([0.3]), np.ones(1))[0] - q * q * (3 - 2 * q)) < 1e-15


def test_the_weight_is_continuous_across_a_line_between_cells():
    # Walking across the line between two cells, the weight falls to 0 and rises again without a jump.
    u = np.linspace(0.3, 0.7, 4001)
    cu, cv, i, j, d1, d2 = centres(u, np.zeros_like(u), 3, 0.0)
    weight = cell_weight(d1, d2, np.ones_like(u))
    assert weight.min() == 0.0 and np.abs(np.diff(weight)).max() < 0.01
    assert weight[0] > 0.9 and weight[-1] > 0.9


@pytest.mark.parametrize("share", [0.25, 0.5, 0.75])
def test_the_part_of_the_cells_that_are_on_is_the_share(share):
    i, j = np.meshgrid(np.arange(40), np.arange(40))
    for seed in (0, 77):
        assert abs(cell_on(i, j, seed, share).mean() - share) < 0.05, (share, seed)


def test_no_cell_is_on_at_a_share_of_zero_and_all_are_at_one():
    i, j = np.meshgrid(np.arange(-20, 20), np.arange(-20, 20))
    assert cell_on(i, j, 5, 0.0).sum() == 0
    assert cell_on(i, j, 5, 1.0).sum() == i.size
    frame = noise(60, 90)
    assert np.array_equal(mirrored(frame, share=0.0, solidity=1.0, texture=0.0), frame)


def test_a_cells_turn_is_spin_times_a_turn_of_chance():
    i, j = np.meshgrid(np.arange(30), np.arange(30))
    assert np.array_equal(cell_turn(i, j, 4, 0.0), np.zeros(i.shape))
    full, half = cell_turn(i, j, 4, 1.0), cell_turn(i, j, 4, 0.5)
    assert np.allclose(half, full / 2) and full.min() >= 0.0 and full.max() <= 2 * math.pi
    assert full.max() > 6.0 and full.min() < 0.3


def test_each_stream_of_the_lattice_is_its_own():
    # The four numbers of one cell are four different draws.
    i, j = np.meshgrid(np.arange(50), np.arange(50))
    draws = [_h(i, j, 9, k).ravel() for k in (1, 2, 3, 4)]
    for a in range(4):
        for b in range(a + 1, 4):
            assert abs(np.corrcoef(draws[a], draws[b])[0, 1]) < 0.1, (a, b)


# The texture gate


def test_the_gate_keeps_the_effect_to_the_rough_half_of_a_picture():
    height, width = 180, 320
    ramp = np.linspace(0.1, 0.9, 160)
    left = np.repeat(np.repeat(linear_to_srgb(ramp)[None, :, None], 3, axis=2), height, axis=0)
    frame = np.concatenate([left, noise(height, 160, seed=8)], axis=1)
    kf, kc = max(1, round(0.004 * height)), max(1, round(0.03 * height))
    far = 160 - (kf + kc) - 1
    on = mirrored(frame, solidity=0.9, share=1.0, texture=1.0)
    assert np.array_equal(on[:, :far], frame[:, :far]), "the smooth ramp changed"
    assert not np.array_equal(on[:, 160:], frame[:, 160:])
    changed_right = np.any(on[:, 160:] != frame[:, 160:], axis=2).mean()
    assert changed_right > 0.2, changed_right
    off = mirrored(frame, solidity=0.9, share=1.0, texture=0.0)
    assert not np.array_equal(off[:, :far], frame[:, :far]), "with the texture gate off the ramp is left alone"
    assert np.any(off[:, :far] != frame[:, :far], axis=2).mean() > 0.2
    assert not np.array_equal(off[:, 160:], frame[:, 160:])


def test_the_gate_is_a_number_from_zero_to_one_that_is_zero_on_flat_light_and_one_on_noise():
    flat = np.full((90, 160), 0.4)
    assert np.array_equal(texture_gate(flat, 90), np.zeros((90, 160)))
    rough = srgb_to_linear(noise(90, 160, seed=2)) @ LUMINANCE
    gate = texture_gate(rough, 90)
    assert gate.min() >= 0.0 and gate.max() <= 1.0 and gate.mean() > 0.9
    # The gate needs only the luminance and the height: a frame of any width.
    assert texture_gate(rough[:, :40], 90).shape == (90, 40)


def test_the_texture_weight_is_the_mix_between_everywhere_and_the_gate():
    # On a smooth ramp the gate is 0, so the effect there is (1 - texture) of what it is at texture 0.
    height, width = 180, 320
    ramp = np.linspace(0.1, 0.9, 160)
    left = np.repeat(np.repeat(linear_to_srgb(ramp)[None, :, None], 3, axis=2), height, axis=0)
    frame = np.concatenate([left, noise(height, 160, seed=8)], axis=1)
    base = srgb_to_linear(frame)
    changes = dict(solidity=1.0, share=1.0, scatter=0.0)
    full = srgb_to_linear(mirrored(frame, texture=0.0, **changes)) - base
    assert np.abs(full[:, :140]).max() > 0.05
    for texture in (0.25, 0.5, 0.8):
        out = srgb_to_linear(mirrored(frame, texture=texture, **changes)) - base
        assert np.allclose(out[:, :140], (1.0 - texture) * full[:, :140], atol=1e-9, rtol=0), texture
        # Where the gate is 1, on the noise, the effect is what it is at texture 0.
        assert np.allclose(out[:, 190:], full[:, 190:], atol=1e-9, rtol=0), texture


# The outward weight, flat frames, the mix


def test_outward_one_keeps_the_centre_pixel_and_outward_zero_does_not():
    frame = noise(181, 321, seed=12)
    changes = dict(texture=0.0, share=1.0, solidity=1.0, spin=0.0, scatter=0.0, cell=0.3, folds=7.0)
    flat_out = mirrored(frame, outward=1.0, **changes)
    assert np.array_equal(flat_out[90, 160], frame[90, 160])
    # Away from the centre the effect shows.
    assert not np.array_equal(flat_out[:20], frame[:20])
    # A pixel's weight falls as the pixel nears the centre: more change near the edges than near the middle.
    near = np.abs(flat_out - frame)[70:110, 130:190].mean()
    far = np.abs(flat_out - frame)[:40].mean()
    assert near < far
    # Without it the centre pixel is in a cell that mirrors, at some pixel nearby that is not the centre itself.
    plain = mirrored(frame, outward=0.0, **changes)
    assert not np.array_equal(plain[85:96, 155:166], frame[85:96, 155:166])


def test_outward_is_the_stepped_copies_place_weight_turned_over():
    frame = noise(61, 101, seed=13)
    changes = dict(texture=0.0, share=1.0, solidity=1.0, scatter=0.0, cell=0.3)
    plain = srgb_to_linear(mirrored(frame, outward=0.0, **changes)) - srgb_to_linear(frame)
    for outward in (0.5, 1.0):
        out = srgb_to_linear(mirrored(frame, outward=outward, **changes)) - srgb_to_linear(frame)
        weight = (1.0 - outward * place_weight(61, 101, 1.0))[..., None]
        # The mix is linear in the weight, up to the conversions' round trip.
        assert np.allclose(out, weight * plain, atol=1e-9, rtol=0), outward
    assert np.abs(plain).max() > 0.1


@pytest.mark.parametrize("grey", [0.0, 0.2, 0.5, 1.0])
def test_a_flat_frame_stays_flat_at_any_setting(grey):
    frame = np.full((50, 70, 3), grey)
    for solidity in (0.3, 1.0):
        for cell in (0.04, 0.15, 0.6):
            for folds in (2.0, 5.0, 16.0):
                for share, scatter, spin, texture, outward in ((1.0, 0.4, 1.0, 0.0, 0.0), (0.5, 0.0, 0.0, 0.5, 1.0), (1.0, 0.2, 0.5, 1.0, 0.3)):
                    out = mirrored(
                        frame, solidity=solidity, cell=cell, folds=folds, share=share, scatter=scatter, spin=spin,
                        texture=texture, outward=outward,
                    )
                    assert np.abs(out - frame).max() < 1e-12, (grey, solidity, cell, folds, share, scatter, spin, texture, outward)


def test_the_result_is_the_picture_and_its_mirrored_self_mixed_in_linear_light():
    frame = noise(100, 150, seed=14)
    changes = dict(share=1.0, texture=0.0, scatter=0.1)
    full = srgb_to_linear(mirrored(frame, solidity=1.0, **changes))
    base = srgb_to_linear(frame)
    for solidity in (0.25, 0.6):
        out = srgb_to_linear(mirrored(frame, solidity=solidity, **changes))
        assert np.allclose(out, (1 - solidity) * base + solidity * full, atol=1e-9, rtol=0), solidity


def test_solidity_zero_gives_the_frame_itself():
    frame = floats(synth.scene())
    assert mirrored(frame, solidity=0.0) is frame


def test_pixels_that_take_none_of_the_mirror_keep_the_inputs_own_numbers():
    frame = noise(80, 120, seed=15)
    out = mirrored(frame, solidity=0.9)
    seed, u, v, cu, cv, i, j, d1, d2, weight = internals(80, 120)
    unchanged = weight == 0.0
    assert unchanged.mean() > 0.2
    assert np.array_equal(out[unchanged], frame[unchanged])


# Sizes, seeds, time, edges, shapes


def blobs(width, height, seed=3):
    """Smooth coloured blobs, in sRGB."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:height, 0:width]
    y, x = (y + 0.5) / height, (x + 0.5) / height
    out = np.zeros((height, width, 3))
    for _ in range(40):
        cx, cy, r = rng.uniform(0, width / height), rng.uniform(0, 1), rng.uniform(0.03, 0.12)
        out += np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r))[..., None] * rng.random(3)
    return np.clip(out / out.max(), 0.0, 1.0)


def shrunk(picture):
    height, width = picture.shape[:2]
    return picture.reshape(height // 2, 2, width // 2, 2, 3).mean(axis=(1, 3))


def test_the_same_picture_at_two_sizes_gets_the_same_rosettes():
    # Measured on 2026-12-02 at solidity 1: 0.054 levels of 255 on average. The bound is twice that.
    large = blobs(640, 360)
    changes = dict(solidity=1.0, texture=0.0)
    big = mirrored(large, **changes)
    small = mirrored(shrunk(large), **changes)
    assert np.abs(big - large).mean() * 255 > 3.0, "the effect did nothing"
    difference = np.abs(shrunk(big) - small).mean() * 255
    assert difference < 0.11, difference
    # A cell set in pixels and not as a part of the height would put the rosettes in other places.
    wrong = mirrored(shrunk(large), **{**changes, "cell": 0.15 * 2})
    assert np.abs(shrunk(big) - wrong).mean() * 255 > 1.0


def test_the_output_does_not_depend_on_the_frames_index_or_seconds():
    frame = floats(synth.scene(160, 90))
    first = mirrored(frame, solidity=0.9, fps=24.0, info=FrameInfo(0, 0.0))
    for info in (FrameInfo(1, 1 / 24), FrameInfo(97, 4.04), FrameInfo(100000, 4166.7)):
        assert np.array_equal(first, mirrored(frame, solidity=0.9, fps=24.0, info=info))
    assert not np.array_equal(first, frame)


def test_another_seed_gives_another_picture_and_the_same_seed_the_same():
    frame = floats(synth.scene(160, 90))
    one, same, other = (mirrored(frame, seed=s, solidity=0.9) for s in (1, 1, 2))
    assert np.array_equal(one, same)
    assert not np.array_equal(one, other)
    assert np.abs(one - other).max() > 0.02


def test_it_takes_one_whole_number_from_its_stream_when_it_is_made_and_nothing_after():
    from sensorium.effects import Context

    rng, twin = np.random.default_rng(5), np.random.default_rng(5)
    instance = EFFECT(Context(32, 18, None, rng))
    twin.integers(0, 2**31)
    assert rng.bit_generator.state == twin.bit_generator.state
    instance.apply(noise(18, 32), settings(solidity=1.0), INFO)
    assert rng.bit_generator.state == twin.bit_generator.state


def test_a_bright_line_at_the_edge_is_mirrored_and_not_smeared():
    # Cells near the edge read points past it. Filled by repeating the edge pixel, those reads would draw a bright
    # band; filled from a mirror, only a read that lands on the line itself is bright.
    height, width = 120, 200
    frame = np.zeros((height, width, 3))
    frame[:, 0] = 1.0
    frame[:, -1] = 1.0
    changes = dict(solidity=1.0, share=1.0, texture=0.0, cell=0.5, scatter=0.0, spin=0.0, folds=2.0)
    out = mirrored(frame, **changes)
    seed, u, v, cu, cv, i, j, d1, d2, weight = internals(height, width, **changes)
    fu, fv = fold(u - cu, v - cv, 0.0, 2)
    sx = (cu + fu) * 0.5 * height + (width - 1) / 2
    inner = np.zeros((height, width), bool)
    inner[:, 2:-2] = True
    past = inner & (weight > 0.0) & ((sx < -1.5) | (sx > width - 1 + 1.5))
    assert past.sum() > 300, past.sum()
    # The pixel keeps (1 - mix) of its own value, which is 0 away from the edge columns: the read added no light.
    assert np.abs(out[past]).max() < 1e-12
    # Where the read does land on the line, the line shows.
    on_line = inner & (weight == 1.0) & ((np.abs(sx) < 0.25) | (np.abs(sx - (width - 1)) < 0.25))
    assert on_line.sum() > 10 and out[on_line].min() > 0.8


@pytest.mark.parametrize("shape", [(1, 1), (7, 3), (3, 7), (5, 200), (200, 5), (333, 17), (17, 333)])
def test_odd_shapes_come_back_with_their_shape_and_finite_values(shape):
    frame = noise(*shape, seed=16)
    for changes in ({}, {"texture": 0.0}, {"outward": 1.0, "texture": 0.0}, {"cell": 0.04, "folds": 16.0, "texture": 0.0}):
        out = mirrored(frame, solidity=1.0, share=1.0, **changes)
        assert out.shape == frame.shape and np.isfinite(out).all()
        assert out.min() >= 0.0 and out.max() <= 1.0


def test_alike_keeps_pale_chips_off_a_dark_bar_and_leaves_a_rough_wall_its_rosettes():
    # A pale rough wall, and a dark bar before it, at the psilocybin draft's values. Without `alike` the mirrored cells lay pieces
    # of the wall on the bar.
    draft = json.loads((Path(__file__).parents[1] / "web/profiles/psilocybin-draft.json").read_text(encoding="utf-8"))
    params = next(use["params"] for use in draft["effects"] if use["effect"] == "symmetrical-texture-repetition")
    alike = params["alike"][-1][1]
    values = {"solidity": 0.2, **{name: params[name][-1][1] for name in ("cell", "folds", "share", "texture", "outward")}}
    height, width = 360, 480
    wall = np.repeat((190 + 30 * (2 * np.random.default_rng(1).random((height, width, 1)) - 1)) / 255, 3, axis=2)

    def change(frame, **more):
        return np.abs(mirrored(frame, **values, **more) - frame) * 255

    for wide in (6, 9):
        barred = wall.copy()
        bar = np.s_[:, width // 4 : width // 4 + wide]
        barred[bar] = 35 / 255
        assert change(barred)[bar].mean() > 12, f"a bar of {wide} takes no chips without `alike`, so it proves nothing"
        assert change(barred, alike=alike)[bar].mean() < 5, f"pale chips on a bar of {wide}"
    assert change(wall, alike=alike).mean() >= 0.9 * change(wall).mean(), "the wall lost its rosettes"


def test_it_does_not_flash_by_itself():
    assert EFFECT.flicker is False


def test_it_does_not_write_into_its_input():
    frame = floats(synth.scene(160, 90))
    before = frame.copy()
    mirrored(frame, solidity=0.9, texture=0.0)
    assert np.array_equal(frame, before)
