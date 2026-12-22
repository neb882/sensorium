"""Colour enhancement: the numbers behind its one-line summary."""

import numpy as np
import pytest

from conftest import INFO, make
from sensorium import synth
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import get_effect

EFFECT = get_effect("colour-enhancement")


def run(picture, vividness, spare=0.0):
    frame = picture.astype(np.float64) / 255.0
    return frame, make(EFFECT).apply(frame, {"vividness": vividness, "spare": spare}, INFO)


def test_the_srgb_curve_goes_there_and_back():
    values = np.linspace(0, 1, 1001)
    assert np.allclose(linear_to_srgb(srgb_to_linear(values)), values, atol=1e-12)
    assert srgb_to_linear(np.array([0.0, 1.0])).tolist() == [0.0, 1.0]
    assert abs(srgb_to_linear(np.array([0.5]))[0] - 0.21404114) < 1e-8


@pytest.mark.parametrize("picture", [synth.chart(), synth.scene()], ids=["chart", "scene"])
@pytest.mark.parametrize("vividness", [0.3, 1.0, 2.0])
def test_every_colour_moves_straight_away_from_grey_and_keeps_its_luminance(picture, vividness):
    frame, out = run(picture, vividness)
    before, after = srgb_to_linear(frame), srgb_to_linear(out)
    grey = (before @ LUMINANCE)[..., None]
    assert np.allclose(after @ LUMINANCE, grey[..., 0], atol=1e-9), "luminance changed"
    away_before, away_after = before - grey, after - grey
    # The same direction from grey: the move is the old one times a single number per pixel, from 1 up to
    # 1 + vividness.
    size_before = np.abs(away_before).max(axis=-1)
    size_after = np.abs(away_after).max(axis=-1)
    coloured = size_before > 1e-6
    factor = size_after[coloured] / size_before[coloured]
    assert np.allclose(away_after[coloured], away_before[coloured] * factor[:, None], atol=1e-9)
    assert factor.min() >= 1 - 1e-9 and factor.max() <= 1 + vividness + 1e-9
    assert factor.max() > 1 + vividness * 0.5, "no colour got even half the move"


def test_grey_stays_grey_and_the_most_vivid_colours_stay_where_they_are():
    greys = np.repeat(np.linspace(0, 255, 64).astype(np.uint8)[None, :, None], 3, axis=2)
    frame, out = run(greys, 2.0)
    assert np.allclose(out, frame, atol=1e-12)
    primaries = np.array([[[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 255, 255], [128, 0, 0]]], np.uint8)
    frame, out = run(primaries, 2.0)
    assert np.allclose(out, frame, atol=1e-12)


def test_more_vividness_never_moves_a_colour_less():
    picture = synth.scene()
    frame, low = run(picture, 0.4)
    _, high = run(picture, 0.8)
    grey = (srgb_to_linear(frame) @ LUMINANCE)[..., None]
    assert (np.abs(srgb_to_linear(high) - grey) >= np.abs(srgb_to_linear(low) - grey) - 1e-9).all()


def test_it_adds_no_hard_edge_to_a_smooth_run_of_colours():
    # The first version limited each pixel by a search and drew an edge of 18 levels into the chart's blue.
    picture = synth.chart()[70:120]  # the band from full colour down to black
    _, out = run(picture, 0.3)
    before = np.abs(np.diff(picture.astype(int), axis=1)).max(axis=-1)
    after = np.abs(np.diff(np.rint(out * 255).astype(int), axis=1)).max(axis=-1)
    assert (after - before).max() <= 2


# --- FX-38: no colour is pushed to the edge of the screen's colours -------------------------------------------------


@pytest.mark.parametrize("picture", [synth.chart(), synth.scene()], ids=["chart", "scene"])
@pytest.mark.parametrize("vividness", [0.5, 1.0, 2.0])
def test_a_colour_spends_at_most_vividness_over_one_plus_vividness_of_its_room(picture, vividness):
    # Fault 7 of "Faults seen by a second model": at a vividness of 2 a colour with little room went all the way to
    # the edge (the tan leaf litter, its blue pushed to nothing), while one with none hardly moved.
    frame, out = run(picture, vividness)
    before, after = srgb_to_linear(frame), srgb_to_linear(out)
    grey = (before @ LUMINANCE)[..., None]
    away = before - grey
    with np.errstate(divide="ignore", invalid="ignore"):
        reach = np.where(away > 1e-6, (1 - grey) / away, np.where(away < -1e-6, grey / -away, np.inf)).min(axis=-1)
    size_before = np.abs(away).max(axis=-1)
    size_after = np.abs(after - grey).max(axis=-1)
    limited = (size_before > 1e-3) & np.isfinite(reach) & (reach - 1 > 1e-3) & (reach - 1 < 5)
    spent = (size_after[limited] / size_before[limited] - 1) / (reach[limited] - 1)
    share = vividness / (1 + vividness)
    assert spent.max() <= share + 1e-6, spent.max()
    # The test is only worth something if many colours had a limit and some got near it.
    assert limited.sum() > 100 and spent.max() > 0.8 * share


def test_twice_the_vividness_still_moves_a_colour_with_little_room_further():
    # Under the old limit a colour with little room had spent it all by a vividness of 1.
    tan = np.array([[[153, 115, 77]]], np.uint8)
    moved = [np.abs(srgb_to_linear(run(tan, v)[1]) - srgb_to_linear(tan / 255.0)).max() for v in (1.0, 2.0)]
    assert moved[1] > 1.2 * moved[0], moved


def test_spare_leaves_a_faint_colour_be_and_moves_a_strong_one_as_before():
    """FX-76: a pale sky holds a trace of blue, and moved as far as a leaf it reads as another colour."""
    picture = np.array([[[205, 214, 222], [160, 152, 146], [90, 140, 50]]], dtype=np.uint8)  # sky, wall, leaf
    frame, plain = run(picture, 2.0)
    _, spared = run(picture, 2.0, spare=1.0)
    moved = np.abs(plain - frame).max(axis=-1)[0]
    kept = np.abs(spared - frame).max(axis=-1)[0]
    assert moved[0] > 0.04 and moved[1] > 0.04, "without it the sky and the wall move"
    assert kept[0] < 0.005 and kept[1] < 0.005, "with it they stay"
    assert np.array_equal(plain[0, 2], spared[0, 2]), "the leaf moves in full either way"
