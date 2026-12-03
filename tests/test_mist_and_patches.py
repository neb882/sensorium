"""Mist that moves and static in patches (FX-23): `patchy` and `rise` of visual haze, and `patchy` of visual noise.

At `patchy` 0 both effects are as they were: the hashes on record in `tests/golden/` hold that, with the tests of
each effect. These check what the clouds do.
"""

import zlib

import numpy as np
import pytest

from conftest import ROOT, make
from sensorium import flash
from sensorium.colour import srgb_to_linear
from sensorium.effects import Context, FrameInfo, get_effect
from sensorium.effects.nystagmus import span
from sensorium.effects.visual_noise import BLUE, GREEN, GREY, RED, grain_field, time_step
from sensorium.io import read_image
from sensorium.profile import parse_profile
from sensorium.render import render

HAZE = get_effect("visual-haze")
NOISE = get_effect("visual-noise")


def haze_values(density=0.9, lightness=0.0, patchy=1.0, rise=0.0, floor=0.0):
    return {"density": density, "lightness": lightness, "patchy": patchy, "rise": rise, "floor": floor}


def noise_values(amount=0.2, size=0.005, rate=24.0, colour=0.0, patchy=1.0):
    return {"amount": amount, "size": size, "rate": rate, "colour": colour, "patchy": patchy}


def profile(effect, params):
    """A profile of one effect at intensity 1: the strength parameter rises to its value, the rest are held."""
    strength = {"visual-haze": "density", "visual-noise": "amount"}[effect]
    curves = {k: [[0, 0], [1, v]] if k == strength else [[0, v]] for k, v in params.items()}
    use = {"effect": effect, "standing": "guessed", "source": "The test.", "params": curves}
    return parse_profile({"format": 1, "name": "patches", "class": "test", "about": "The test.", "effects": [use]})


def pan(count=96):
    """The slow pan of the photograph of tests/test_visual_acuity_enhancement.py, its first `count` frames."""
    photo = read_image(ROOT / "docs/images/source.png")
    return [photo[40:310, x : x + 480] for x in (int(160 * i / 287) for i in range(288))][:count]


# --- off -------------------------------------------------------------------------------------------------------


def test_rise_changes_nothing_while_the_haze_is_even():
    frame = np.random.default_rng(1).random((36, 64, 3))
    still = make(HAZE, 64, 36, fps=24.0).apply(frame, haze_values(0.5, 0.7, 0.0, 0.0), FrameInfo(30, 1.25))
    rising = make(HAZE, 64, 36, fps=24.0).apply(frame, haze_values(0.5, 0.7, 0.0, 0.3), FrameInfo(30, 1.25))
    assert np.array_equal(still, rising)


@pytest.mark.parametrize("effect, values", [(HAZE, haze_values(0.0, 0.3, 1.0, 0.3)), (NOISE, noise_values(0.0, patchy=1.0))])
def test_with_no_strength_the_frame_comes_back_as_it_is_even_in_patches(effect, values):
    frame = np.random.default_rng(2).random((36, 64, 3))
    assert make(effect, 64, 36, fps=24.0).apply(frame, values, FrameInfo(5, 0.2)) is frame


@pytest.mark.parametrize("effect, values", [(HAZE, haze_values(0.6, 0.8, 0.7, 0.2)), (NOISE, noise_values(colour=0.5, patchy=0.8))])
def test_in_patches_the_render_is_repeatable_and_a_seed_gives_its_own(effect, values):
    frame = np.random.default_rng(3).random((90, 160, 3))
    a, b, c = (make(effect, 160, 90, fps=24.0, seed=s).apply(frame, values, FrameInfo(40, 40 / 24)) for s in (4, 4, 5))
    assert np.array_equal(a, b)
    assert np.abs(a - c).max() > 0.05


# --- what the clouds do ----------------------------------------------------------------------------------------


# One frame holds few hills of the cloud (the larger are half the fitted height across), so the shares differ from
# seed to seed: over 30 seeds at 640 by 360, the haze's clear part ran from 6 to about 60 per cent and its thick part
# from 15 to about 70. The order's fifths are held on the mean of eight seeds, and every seed has some of each.
SEEDS = range(8)


def test_on_a_flat_grey_a_fifth_of_the_frame_is_clear_and_a_fifth_has_most_of_the_veil():
    grey = np.full((360, 640, 3), 0.5)
    clear, thick = [], []
    for seed in SEEDS:
        out = make(HAZE, 640, 360, fps=24.0, seed=seed).apply(grey, haze_values(0.9, 0.0, 1.0, 0.1), FrameInfo(0, 0.0))
        even = make(HAZE, 640, 360, fps=24.0, seed=seed).apply(grey, haze_values(0.9, 0.0, 0.0, 0.1), FrameInfo(0, 0.0))
        # The share of the veil at each pixel, in linear light, where the veil is mixed: 0 where there is none, 1 where
        # it is all of density.
        darkened = (srgb_to_linear(0.5) - srgb_to_linear(out[..., 0])) / (srgb_to_linear(0.5) - srgb_to_linear(even[..., 0]))
        clear.append((np.abs(out[..., 0] - 0.5) <= 1 / 255).mean())
        thick.append((darkened > 0.5).mean())
    print("clear", np.round(clear, 3), "most of the veil", np.round(thick, 3))
    assert np.mean(clear) >= 0.2 and np.mean(thick) >= 0.2
    assert min(clear) >= 0.05 and min(thick) >= 0.05


def test_on_a_flat_grey_a_fifth_of_the_frame_has_no_grain_and_a_fifth_has_most_of_it():
    grey = np.full((360, 640, 3), 0.5)
    info = FrameInfo(0, 0.0)
    clear, thick = [], []
    for seed in SEEDS:
        out = make(NOISE, 640, 360, fps=24.0, seed=seed).apply(grey, noise_values(patchy=1.0), info) - 0.5
        everywhere = make(NOISE, 640, 360, fps=24.0, seed=seed).apply(grey, noise_values(patchy=0.0), info) - 0.5
        grained = np.abs(everywhere) > 3 / 255  # pixels the grain moves well away from the grey without patches
        clear.append((np.abs(out) <= 1 / 255)[grained].mean())
        thick.append((out / np.where(grained, everywhere, 1.0) > 0.5)[grained].mean())
    print("clear", np.round(clear, 3), "most of the grain", np.round(thick, 3))
    assert np.mean(clear) >= 0.2 and np.mean(thick) >= 0.2
    assert min(clear) >= 0.05 and min(thick) >= 0.05


@pytest.mark.parametrize("which", ["haze", "noise"])
def test_the_clouds_are_the_same_parts_of_the_frame_at_two_sizes(which):
    def clouds(width, height):
        effect = make(HAZE if which == "haze" else NOISE, width, height, fps=24.0)
        return effect.clouds(height, width, 0.2, 1.5) if which == "haze" else effect.patches(height, width, 1.5)

    small, large = clouds(320, 180), clouds(640, 360)
    halved = large.reshape(180, 2, 320, 2).mean(axis=(1, 3))
    print("largest difference", np.abs(halved - small).max(), "mean", np.abs(halved - small).mean())
    assert np.abs(halved - small).max() < 0.05 and np.abs(halved - small).mean() < 0.005
    assert small.min() == 0.0 and small.max() == 1.0


@pytest.mark.parametrize("rise", [0.1, -0.1])
def test_the_mist_at_2_seconds_is_the_mist_at_0_moved_up_by_twice_rise(rise):
    width, height = 640, 360
    haze = make(HAZE, width, height, fps=24.0)
    before, after = haze.clouds(height, width, rise, 0.0), haze.clouds(height, width, rise, 2.0)
    move = round(2 * rise * span(height, width))  # 72 pixels, up for a rise above 0
    if move > 0:
        moved, kept = before[move:], after[:-move]
    else:
        moved, kept = before[:move], after[-move:]
    same = np.corrcoef(moved.ravel(), kept.ravel())[0, 1]
    unmoved = np.corrcoef(before.ravel(), after.ravel())[0, 1]
    print("moved", same, "in place", unmoved, "largest difference moved", np.abs(moved - kept).max())
    assert same > 0.97 and unmoved < 0.6
    # Loosely: the clouds also change shape as they go, by a fifth of a pattern in this time.
    assert np.abs(moved - kept).mean() < 0.06


@pytest.mark.parametrize("which", ["haze", "noise"])
def test_the_clouds_change_without_a_jump(which):
    # Frame by frame at 24 a second over more than one change of pattern (the haze at rise 0.3 slides to a new one
    # every 3.3 seconds, the grain's every 10 seconds): no pixel moves far between frames, and the step across a
    # change of pattern is no larger than the others.
    width, height, fps = 320, 180, 24
    effect = make(HAZE if which == "haze" else NOISE, width, height, fps=fps)
    seconds = 4.0 if which == "haze" else 11.0
    times = np.arange(0.0, seconds, 1 / fps) if which == "haze" else np.arange(9.0, seconds, 1 / fps)

    def cloud(t):
        return effect.clouds(height, width, 0.3, t) if which == "haze" else effect.patches(height, width, t)

    steps, previous = [], cloud(times[0])
    for t in times[1:]:
        current = cloud(t)
        steps.append(np.abs(current - previous).max())
        previous = current
    steps = np.array(steps)
    print("largest step", steps.max(), "median", np.median(steps))
    assert steps.max() < 0.25
    assert steps.max() < 1.5 * np.median(steps)


# --- flashing --------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("lightness, rise", [(0.0, 0.3), (1.0, -0.3)])
def test_moving_mist_at_the_top_of_its_ranges_keeps_the_pan_under_the_limit(lightness, rise):
    fps = 24.0
    inputs = pan()
    outputs = list(render(inputs, profile("visual-haze", haze_values(0.9, lightness, 1.0, rise)), 1.0, fps=fps))
    before, after = flash.measure(inputs, fps), flash.measure(outputs, fps)
    print("worst block, flashes a second:", before.worst_block, "before,", after.worst_block, "after")
    assert after.worst_block <= 2.5 and not after.over_area, (before, after)


GREYS = (0.1, 0.5, 0.8, 0.95)


def grey_series(width, height, fps, colours, greys=GREYS, seconds=3):
    """The luminance of each block, frame by frame, of flat greys through the grain at the top of its ranges, with
    the render's seed for an effect in the first place, at patchy 0 and 1: {(colour, patchy, grey): frames by rows
    by columns}. On a flat grey a pixel is its grey plus its grain times its amount, so the grain and the cloud are
    worked out once a frame for every grey, from the effect's own `grain_field` and `patches`, and each pixel's
    light is looked up in `flash`'s tables, as `block_luminance` does. `test_the_grey_series_is_the_render` holds
    this to the render."""
    stream = np.random.SeedSequence([0, 0, zlib.crc32(b"visual-noise")])
    effect = NOISE(Context(width, height, fps, np.random.default_rng(stream)))
    cell = max(1, round(0.005 * span(height, width)))
    rows, columns = -(-height // cell), -(-width // cell)
    cell_row, cell_column = (np.arange(height) // cell)[:, None], (np.arange(width) // cell)[None, :]
    down, across = flash._overlaps(height, flash.GRID[0]), flash._overlaps(width, flash.GRID[1])
    series = {(c, p, g): [] for c in colours for p in (0.0, 1.0) for g in greys}
    for index in range(int(round(fps * seconds))):
        n = time_step(index / fps, fps)
        cloud = effect.patches(height, width, index / fps)
        for colour in colours:
            if colour == 0.0:
                fields, tables = [grain_field(columns, rows, n, effect.seed, GREY)], [flash._TABLES.sum(axis=0)]
            else:
                fields, tables = [grain_field(columns, rows, n, effect.seed, k) for k in (RED, GREEN, BLUE)], flash._TABLES
            for patchy, local in ((0.0, 0.3), (1.0, 0.3 * cloud)):
                grains = [local * f[cell_row, cell_column] for f in fields]
                for g in greys:
                    g8 = round(g * 255) / 255
                    light = sum(t[np.rint(np.clip(g8 + d, 0.0, 1.0) * 255.0).astype(np.uint8)] for d, t in zip(grains, tables))
                    series[colour, patchy, g].append(down @ light @ across.T / (height * width))
    return {key: np.array(blocks) for key, blocks in series.items()}


def test_the_grey_series_is_the_render():
    width, height, fps, g = 320, 180, 24, 0.5
    straight = grey_series(width, height, fps, (0.0, 1.0), greys=(g,), seconds=1)
    frames = [np.full((height, width, 3), round(g * 255), np.uint8)] * fps
    for colour in (0.0, 1.0):
        for patchy in (0.0, 1.0):
            params = noise_values(0.3, 0.005, fps, colour, patchy)
            out = render(frames, profile("visual-noise", params), 1.0, seed=0, fps=fps)
            rendered = np.array([flash.block_luminance(f) for f in out])
            assert np.abs(straight[colour, patchy, g] - rendered).max() < 1e-12, (colour, patchy)


@pytest.mark.parametrize("width, height", [(320, 180), (180, 320)])
def test_static_in_patches_flashes_no_more_than_the_grain_everywhere_on_flat_greys(width, height):
    # The clips of the grain's own tests (tests/test_visual_noise.py) at two of its shapes: four greys, grey grain at
    # 24 and 60 frames a second and coloured grain at 60. The worst block over the clips of a shape at patchy 1 is no
    # higher than at patchy 0, and each is under the grain's line of 2.5. A single clip can rise (at grey 0.5 from 0
    # to 1 flash a second): the grain makes a flat grey's light larger, so a patch that comes or goes over a block
    # moves its light, slowly, by about the size of a swing (docs/reports/FX-23.md).
    worst = {0.0: [], 1.0: []}
    for fps, colours in [(24, (0.0,)), (60, (0.0, 1.0))]:
        for (colour, patchy, g), blocks in grey_series(width, height, fps, colours).items():
            worst[patchy].append(flash.count(blocks, fps=fps).worst_block)
    print("worst block, flashes a second, everywhere:", worst[0.0], "in patches:", worst[1.0])
    assert max(worst[1.0]) <= max(worst[0.0]) and max(worst[1.0]) <= 2.5


@pytest.mark.parametrize("colour", [0.0, 1.0])
def test_static_in_patches_flashes_no_more_than_the_grain_everywhere_on_the_pan(colour):
    fps = 24.0
    inputs = pan()
    counts = [
        flash.measure(render(inputs, profile("visual-noise", noise_values(0.3, 0.005, fps, colour, p)), 1.0, fps=fps), fps)
        for p in (0.0, 1.0)
    ]
    print("worst block, flashes a second, everywhere:", counts[0].worst_block, "in patches:", counts[1].worst_block)
    assert counts[1].worst_block <= counts[0].worst_block and counts[1].worst_block <= 2.0
