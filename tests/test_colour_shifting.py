"""Colour shifting: hues move, light does not. Sized to what a person would see (docs/PIPELINE.md, "Working fast")."""

import numpy as np

from conftest import INFO, ROOT, make
from sensorium import flash
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.io import read_image
from sensorium.profile import load_profile
from sensorium.render import render
from sensorium.synth import scene

EFFECT = get_effect("colour-shifting")


def shifted(frame, amount, size=0.6, speed=0.15, fps=None, info=INFO, seed=0, tint=0.0):
    height, width = frame.shape[:2]
    values = {"amount": amount, "size": size, "speed": speed, "tint": tint}
    return make(EFFECT, width, height, fps=fps, seed=seed).apply(frame, values, info)


def photograph():
    return read_image(ROOT / "docs/images/source.png").astype(np.float64) / 255.0


def light(frame):
    return srgb_to_linear(frame) @ LUMINANCE


def test_off_it_returns_the_very_array_it_was_handed():
    frame = photograph()
    assert shifted(frame, 0.0) is frame


def test_it_moves_colours_and_keeps_every_pixels_light():
    frame = photograph()
    out = shifted(frame, 0.4)
    assert np.abs(out - frame).mean() > 0.03
    assert np.abs(light(out) - light(frame)).max() < 1e-6
    assert out.min() >= 0.0 and out.max() <= 1.0


def test_greys_black_and_white_do_not_move():
    ramp = np.repeat(np.linspace(0.0, 1.0, 64)[None, :, None], 36, axis=0).repeat(3, axis=2)
    assert np.abs(shifted(ramp, 1.0) - ramp).max() < 1e-9


def test_tint_washes_patches_of_grey_and_leaves_strong_colour_black_and_white_alone():
    grey = np.full((90, 160, 3), 0.55)
    out = shifted(grey, 0.0, tint=0.6)
    moved = np.abs(out - grey).max(axis=-1)
    assert 0.15 < (moved > 0.05).mean() < 0.75      # patches, not the whole frame
    assert np.abs(light(out) - light(grey)).max() < 1e-6
    blue = np.zeros((90, 160, 3))
    blue[..., 2] = 0.9
    assert np.abs(shifted(blue, 0.0, tint=1.0) - blue).max() < 1e-9
    for level in (0.0, 1.0):
        flat = np.full((90, 160, 3), level)
        assert np.abs(shifted(flat, 0.0, tint=1.0) - flat).max() < 1e-9
    assert shifted(grey, 0.0, tint=0.0) is grey


def test_regions_go_different_ways_round_the_loop():
    # A flat red frame: some of it turns toward yellow and green (green rises), some toward magenta and blue.
    red = np.zeros((90, 160, 3))
    red[..., 0] = 0.8
    red[..., 1] = red[..., 2] = 0.2
    out = shifted(red, 0.3, size=0.4)
    assert (out[..., 1] > out[..., 2] + 0.05).mean() > 0.1
    assert (out[..., 2] > out[..., 1] + 0.05).mean() > 0.1


def test_the_same_washes_at_two_sizes_of_frame():
    small, large = np.zeros((90, 160, 3)), np.zeros((180, 320, 3))
    for frame in (small, large):
        frame[..., 0], frame[..., 1], frame[..., 2] = 0.8, 0.3, 0.2
    a, b = shifted(small, 0.3), shifted(large, 0.3)
    halved = b.reshape(90, 2, 160, 2, 3).mean(axis=(1, 3))
    assert np.abs(halved - a).mean() < 0.005 and np.abs(halved - a).max() < 0.1


def test_it_wanders_over_time_without_a_jump_and_a_still_is_the_frame_at_no_seconds():
    frame = photograph()[::4, ::4]
    still = shifted(frame, 0.4, info=FrameInfo(7, 3.0))
    assert np.array_equal(still, shifted(frame, 0.4, fps=24.0, info=FrameInfo(0, 0.0)))
    # At the default speed no pixel moves far between two frames, and after two seconds the washes have moved.
    frames = [shifted(frame, 0.4, fps=24.0, info=FrameInfo(i, i / 24.0)) for i in range(49)]
    assert max(np.abs(b - a).max() for a, b in zip(frames, frames[1:])) < 0.15
    assert np.abs(frames[48] - frames[0]).mean() > 0.01
    # At the fastest speed one pattern gives way to the next once a second. The slide is slowest there: the
    # step across that moment is far smaller than the steps in the middle of a slide.
    frames = [shifted(frame, 0.4, speed=1.0, fps=24.0, info=FrameInfo(i, i / 24.0)) for i in range(22, 27)]
    across = max(np.abs(b - a).max() for a, b in zip(frames, frames[1:]))
    middle = np.abs(
        shifted(frame, 0.4, speed=1.0, fps=24.0, info=FrameInfo(13, 13 / 24.0))
        - shifted(frame, 0.4, speed=1.0, fps=24.0, info=FrameInfo(12, 12 / 24.0))
    ).max()
    assert across < 0.08 and across < middle


def test_it_adds_no_flashing_to_a_clip():
    assert EFFECT.flicker is False
    # A pan across the test scene, 4 pixels a frame.
    wide = scene(352, 90)
    frames = [wide[:, 4 * i : 4 * i + 160] for i in range(48)]
    profile = load_profile(ROOT / "tests/profiles/shifting.json")
    out = list(render(frames, profile, 1.0, fps=24.0, seed=0))
    assert flash.measure(out, 24.0).worst_block <= flash.measure(frames, 24.0).worst_block
