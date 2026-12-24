"""Texture liquidation: the numbers behind its one-line summary (FX-25). Sized to what a person would see
(docs/PIPELINE.md, "Working fast")."""

import importlib.util
import json

import numpy as np
import pytest
from PIL import Image

from conftest import INFO, ROOT, make
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import get_effect
from sensorium.effects.texture_liquidation import mirrored_pad, read
from sensorium.flash import measure
from sensorium.io import read_image
from sensorium.profile import parse_profile
from sensorium.render import render
from sensorium.warp import grid, sample
from test_visual_acuity_enhancement import pan

EFFECT = get_effect("texture-liquidation")
DEFAULTS = {"radius": 0.01, "sharpness": 8.0}


def liquidated(frame, amount, **params):
    height, width = frame.shape[:2]
    return make(EFFECT, width, height).apply(frame, {"amount": amount, **DEFAULTS, **params}, INFO)


def photograph():
    return read_image(ROOT / "docs/images/source.png").astype(np.float64) / 255.0


@pytest.mark.parametrize("shape", [(1, 1), (1, 9), (9, 1), (5, 7), (40, 60)])
def test_a_read_is_the_read_of_warp_sample_with_mirrored_edges(shape):
    picture = np.random.default_rng(1).random((*shape, 3))
    pad = 33
    padded = mirrored_pad(picture, pad)
    x, y = grid(*shape)
    for dx, dy in [(-12.3, 4.7), (0.5, -0.25), (30.1, 29.9), (-0.0001, 7.0)]:
        want = sample(picture, x + dx, y + dy, edge="mirror")
        assert np.abs(read(padded, pad, *shape, dx, dy) - want).max() <= 1e-12


def test_amount_0_returns_the_very_array():
    frame = photograph()
    assert liquidated(frame, 0.0, radius=0.03, sharpness=16.0) is frame


@pytest.mark.parametrize("grey", [0, 1, 128, 254, 255])
def test_a_flat_frame_stays_flat(grey):
    frame = np.full((54, 96, 3), grey / 255.0)
    out = liquidated(frame, 1.0, radius=0.03, sharpness=16.0)
    assert np.array_equal(np.rint(out * 255.0), np.full((54, 96, 3), float(grey)))


@pytest.mark.parametrize("sharpness", [1.0, 8.0, 16.0])
def test_a_clean_step_stays_a_step(sharpness):
    # Two flat colours side by side on a frame of 360 by 720. Every pixel further than `radius` from the line
    # between them is unchanged to within a level, and each channel rises from a tenth to nine tenths of the
    # step, read between pixels in a straight line, over at most a third of `radius`.
    height, width, radius = 360, 720, 0.01
    left, right = np.array([0.2, 0.35, 0.6]), np.array([0.85, 0.7, 0.3])
    frame = np.empty((height, width, 3))
    frame[:, : width // 2] = left
    frame[:, width // 2 :] = right
    out = liquidated(frame, 1.0, radius=radius, sharpness=sharpness)
    far = np.abs(np.arange(width) + 0.5 - width / 2) > radius * height
    assert np.abs(out - frame)[:, far].max() * 255.0 <= 1.0
    columns = np.arange(width)
    for channel in range(3):
        part = (out[height // 2, :, channel] - left[channel]) / (right[channel] - left[channel])
        rise = np.interp(0.9, part, columns) - np.interp(0.1, part, columns)
        print("sharpness", sharpness, "channel", channel, "rise in pixels", rise)
        assert rise <= radius * height / 3.0, rise


def test_fine_noise_on_a_grey_is_made_flatter():
    frame = np.clip(0.5 + np.random.default_rng(3).normal(0.0, 0.05, (360, 640, 3)), 0.0, 1.0)
    out = liquidated(frame, 1.0)
    print("spread of the noise before and after:", frame.std(), out.std())
    assert out.std() <= 0.5 * frame.std()


def test_two_sizes_of_frame_give_the_same_picture():
    # The photograph at 640 by 360, and at twice the size (enlarged with Lanczos, so that both hold the same
    # picture), each smoothed at the defaults; the large one is halved by the mean of each 2 by 2 block.
    small = photograph()
    large = np.asarray(Image.fromarray(np.rint(small * 255.0).astype(np.uint8)).resize((1280, 720), Image.LANCZOS)) / 255.0
    halved = liquidated(large, 1.0).reshape(360, 2, 640, 2, 3).mean(axis=(1, 3))
    out = liquidated(small, 1.0)
    difference, change = np.abs(halved - out).mean(), np.abs(out - small).mean()
    print("mean difference between the sizes:", difference, "and the change the effect makes:", change)
    assert difference < 0.01 and change > 3 * difference


def test_new_grain_on_a_still_does_not_make_pixels_jump():
    # A filter that picks a side outright jumps from one side to the other where two sides are alike, and a
    # change of a level is enough to make it. Four frames of the photograph, each with new grain of a level, at
    # the top of the ranges: the change of a pixel from one frame to the next, at its 99th percentile, is no
    # larger than the input's. The block count above does not see such jumps, since they are a pixel or a few
    # across (a pick of the smoothest sector outright left the pan's count as it was, and failed this test).
    photo = read_image(ROOT / "docs/images/source.png")[40:310, :480].astype(np.float64)
    rng = np.random.default_rng(0)
    frames = [np.clip(photo + rng.normal(0.0, 1.0, photo.shape), 0.0, 255.0) / 255.0 for _ in range(4)]
    outs = [liquidated(frame, 1.0, radius=0.03, sharpness=16.0) for frame in frames]
    before = np.percentile(np.abs(np.diff(np.array(frames), axis=0)), 99) * 255.0
    after = np.percentile(np.abs(np.diff(np.array(outs), axis=0)), 99) * 255.0
    print("the 99th percentile of a pixel's change from frame to frame, in levels:", before, "before,", after, "after")
    assert after <= before, (before, after)


# --- FX-70: edges kept at night -------------------------------------------------------------------------------------
# The scenes are tools/scenes.py's own, made by importing `scenes()` from the file by its path (tools/ is not a package).
# The figures are the psilocybin draft's at intensity 1: amount 0.75, radius 0.01, sharpness at its default 8.
DRAFT = {"amount": 0.55, "radius": 0.01, "sharpness": 8.0}


def scenes():
    spec = importlib.util.spec_from_file_location("fx70_scenes", ROOT / "tools" / "scenes.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.scenes()


def adapted(levels, adapt):
    frame = levels.astype(np.float64) / 255.0
    return frame, make(EFFECT, frame.shape[1], frame.shape[0]).apply(frame, {**DRAFT, "adapt": adapt}, INFO)


def kept(frame, out):
    """The order's "kept": the mean of `hypot` of `np.gradient` of the output's lightness over the same of the input's."""

    def edges(picture):
        down, along = np.gradient(np.cbrt(srgb_to_linear(picture) @ LUMINANCE))
        return np.hypot(down, along).mean()

    return edges(out) / edges(frame)


def test_the_psilocybin_drafts_figures_are_these():
    profile = parse_profile(json.loads((ROOT / "web/profiles/psilocybin-draft.json").read_text(encoding="utf-8")))
    values = next(use for use in profile.effects if use.effect.name == "texture-liquidation").values(1.0)
    assert {key: values[key] for key in DRAFT} == DRAFT


def test_a_night_scene_with_adapt_keeps_its_edges_as_a_lit_one_does():
    # Measured at the draft's 0.55 (DR-17): kept 0.7478 on moss, 0.7119 on night with adapt 1 (4.8 percent under) and 0.5957
    # with adapt 0 (20.3 percent under). At 0.45 (DR-15) these were 4.7 and 17.5 percent under. At its earlier 0.75 (FX-70) these were 5.0 and 26.2 percent under and the bound 15.
    found = scenes()
    on_moss = kept(*adapted(found["moss"], 1.0))
    at_night = kept(*adapted(found["night"], 1.0))
    print("kept on moss", on_moss, "on night with adapt 1", at_night)
    assert abs(at_night - on_moss) <= 0.10 * on_moss


@pytest.mark.parametrize("scene", ["moss", "forest"])
def test_adapt_leaves_a_lit_scene_as_it_was(scene):
    levels = scenes()[scene]
    assert np.array_equal(adapted(levels, 1.0)[1], adapted(levels, 0.0)[1])


def test_a_black_frame_with_adapt_stays_black():
    black = np.zeros((54, 96, 3))
    out = make(EFFECT, 96, 54).apply(black, {**DRAFT, "adapt": 1.0}, INFO)
    assert np.isfinite(out).all() and np.array_equal(out, black)


def test_adapt_draws_the_same_pixels_twice():
    levels = scenes()["night"]
    assert np.array_equal(adapted(levels, 1.0)[1], adapted(levels, 1.0)[1])
