"""Colour shifting: hues move, light does not. Sized to what a person would see (docs/PIPELINE.md, "Working fast")."""

import numpy as np

from conftest import INFO, ROOT, make
from sensorium import flash
from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects.colour_shifting import ACROSS_1, ACROSS_2
from sensorium.effects import FrameInfo, get_effect
from sensorium.io import read_image
from sensorium.profile import load_profile
from sensorium.render import render
from sensorium.synth import scene

EFFECT = get_effect("colour-shifting")


def shifted(frame, amount, size=0.6, speed=0.15, fps=None, info=INFO, seed=0, tint=0.0, march=0.0, spare=0.0):
    height, width = frame.shape[:2]
    values = {"amount": amount, "size": size, "speed": speed, "tint": tint, "march": march, "spare": spare}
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


# --- FX-24: the tint keeps off the highlights, and a steady march of hue ------------------------------------------


def test_the_tint_keeps_off_pale_greys_and_washes_mid_greys():
    # With `tint` 1 and `amount` 0, a flat frame of encoded grey 0.9 (above the roll-off's end, 0.85) is unchanged and
    # one of 0.45 (below its start, 0.6) is washed in patches.
    pale = np.full((90, 160, 3), 0.9)
    assert np.abs(shifted(pale, 0.0, tint=1.0) - pale).max() < 1e-9
    mid = np.full((90, 160, 3), 0.45)
    out = shifted(mid, 0.0, tint=1.0)
    assert (np.abs(out - mid).max(axis=-1) > 0.05).mean() > 0.15
    assert np.abs(light(out) - light(mid)).max() < 1e-6
    # Between the ends the wash is weaker: a grey of 0.75 moves less than one of 0.45 in the same patches.
    between = np.full((90, 160, 3), 0.75)
    assert 0.0 < np.abs(shifted(between, 0.0, tint=1.0) - between).max() < np.abs(out - mid).max()


def hue(frame):
    """Each pixel's hue, in degrees: the angle of what sets it apart from its grey, between ACROSS_1 and ACROSS_2.
    That difference carries no luminance, so it lies across the luminance axis."""
    linear = srgb_to_linear(frame)
    away = linear - (linear @ LUMINANCE)[..., None]
    return np.degrees(np.arctan2(away @ ACROSS_2, away @ ACROSS_1))


def test_march_turns_every_hue_by_its_rate_times_the_seconds_and_keeps_the_light():
    red = np.zeros((36, 64, 3))
    red[..., 0], red[..., 1], red[..., 2] = 0.8, 0.2, 0.2
    for seconds, march in ((1.5, 20.0), (4.0, 30.0), (0.5, 7.0)):
        out = shifted(red, 0.0, march=march, fps=24.0, info=FrameInfo(int(seconds * 24), seconds))
        turned = (hue(out) - hue(red) + 180.0) % 360.0 - 180.0
        assert np.abs(turned - march * seconds).max() < 1.0, (seconds, march)
        assert np.abs(light(out) - light(red)).max() < 1e-6
    # A still picture is the frame at 0 seconds: march does not change it, and alone it hands the frame back.
    assert shifted(red, 0.0, march=30.0, info=FrameInfo(7, 3.0)) is red
    # On the photograph with every part switched on, over two seconds, no pixel's light moves: so the march cannot
    # make a block flash.
    frame = photograph()[::2, ::2]
    for i in (0, 7, 24, 48):
        out = shifted(frame, 0.3, tint=0.5, march=30.0, fps=24.0, info=FrameInfo(i, i / 24.0))
        assert np.abs(light(out) - light(frame)).max() < 1e-6
    # It adds to amount's turn: with both, the photograph differs from amount alone after a second.
    one = FrameInfo(24, 1.0)
    moved = shifted(frame, 0.3, march=30.0, fps=24.0, info=one) - shifted(frame, 0.3, fps=24.0, info=one)
    assert np.abs(moved).mean() > 0.01


# --- FX-27: `spare` keeps the turn of hue off the highlights ------------------------------------------------------


def flat(encoded_luminance, direction):
    """A flat frame whose luminance, encoded as sRGB, is `encoded_luminance`, moved from its grey along
    `direction` (carrying no luminance) by a fifth of its luminance."""
    grey = srgb_to_linear(np.float64(encoded_luminance))
    away = np.asarray(direction, dtype=np.float64)
    away = away - (away @ LUMINANCE) / LUMINANCE.sum()
    linear = grey + grey / 5.0 * away / np.abs(away).max()
    assert (linear > 0.0).all() and (linear < 1.0).all()
    return np.broadcast_to(linear_to_srgb(linear), (36, 64, 3)).copy()


def test_spare_keeps_a_pale_sky_from_marching_and_leaves_a_mid_green_alone():
    five = FrameInfo(120, 5.0)
    # A pale blue past the roll-off's end (0.85) does not move with march 20 at 5 seconds; one of 0.8, inside the
    # roll-off, keeps the share the tint keeps there (about a tenth) of its 100 degrees.
    for level, kept in ((0.9, 0.0), (0.8, 0.104)):
        blue = flat(level, [0.0, 0.0, 1.0])
        unspared = (hue(shifted(blue, 0.0, march=20.0, fps=24.0, info=five)) - hue(blue) + 180.0) % 360.0 - 180.0
        assert np.abs(unspared - 100.0).max() < 1.0
        turned = (hue(shifted(blue, 0.0, march=20.0, spare=1.0, fps=24.0, info=five)) - hue(blue) + 180.0) % 360.0 - 180.0
        print(level, "turned by", turned.max(), "degrees with spare 1")
        assert np.abs(turned - 100.0 * kept).max() < 1.0, level
    # A mid green of 0.4 moves as at spare 0, with amount's turn as well.
    green = flat(0.4, [0.0, 1.0, 0.0])
    for spare in (0.5, 1.0):
        assert np.array_equal(
            shifted(green, 0.3, march=20.0, spare=spare, fps=24.0, info=five),
            shifted(green, 0.3, march=20.0, fps=24.0, info=five),
        )
    # Half way, a pale blue of 0.9 turns half as far.
    blue = flat(0.9, [0.0, 0.0, 1.0])
    turned = (hue(shifted(blue, 0.0, march=20.0, spare=0.5, fps=24.0, info=five)) - hue(blue) + 180.0) % 360.0 - 180.0
    assert np.abs(turned - 50.0).max() < 1.0
