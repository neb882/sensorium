"""Patterns on surfaces: ridges drawn from the frame itself. Sized to what a person would see."""

import numpy as np
from PIL import Image

from conftest import INFO, ROOT, make
from sensorium import flash
from sensorium.colour import LUMINANCE, srgb_to_linear
from sensorium.effects import FrameInfo, get_effect
from sensorium.io import read_image

EFFECT = get_effect("environmental-patterning")


def patterned(
    frame, depth, bands=10.0, radius=0.02, detail=0.5, speed=0.15, tint=0.3, fps=None, info=INFO, texture=0.0,
    ceiling=1.0,
):
    height, width = frame.shape[:2]
    values = {
        "depth": depth, "bands": bands, "radius": radius, "detail": detail, "speed": speed, "tint": tint,
        "texture": texture, "ceiling": ceiling,
    }
    return make(EFFECT, width, height, fps=fps).apply(frame, values, info)


def photograph(width=320, height=180):
    picture = Image.open(ROOT / "docs/images/source.png").convert("RGB").resize((width, height), Image.LANCZOS)
    return np.asarray(picture).astype(np.float64) / 255.0


def hill(width=320, height=180, x=160.0, y=90.0):
    """A soft light mound on a mid grey, in a faint warm colour."""
    yy, xx = np.mgrid[0:height, 0:width]
    level = 0.35 + 0.45 * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2.0 * 30.0**2))
    return np.stack([level, level * 0.95, level * 0.9], axis=-1)


def test_off_it_returns_the_very_array_it_was_handed():
    frame = photograph()
    assert patterned(frame, 0.0) is frame


def test_it_draws_ridges_on_the_photograph_and_keeps_within_range():
    frame = photograph()
    out = patterned(frame, 0.5)
    assert np.abs(out - frame).mean() > 0.01
    assert out.min() >= 0.0 and out.max() <= 1.0 and np.isfinite(out).all()


def test_a_flat_frame_and_a_dark_frame_get_no_ridges():
    flat = np.full((90, 160, 3), 0.6)
    assert np.abs(patterned(flat, 0.6) - flat).max() < 1e-9
    # Under a lightness of 0.25 (a luminance of 0.25 cubed) nothing is drawn, however the frame slopes.
    dark = hill() * 0.12
    assert (srgb_to_linear(dark) @ LUMINANCE).max() < 0.25**3
    assert np.abs(patterned(dark, 0.6) - dark).max() < 1e-6


def test_the_ridges_ring_a_mound_and_move_with_it():
    here, there = hill(x=140.0), hill(x=170.0)
    a, b = patterned(here, 0.5), patterned(there, 0.5)
    change = np.abs(a - here).max(axis=-1)
    # Rings: along the row through the mound's top the picture is lighter, then darker, several times.
    row = (a - here)[90, :, 1]
    turns = np.count_nonzero(np.diff(np.sign(row[np.abs(row) > 0.01])))
    assert turns >= 4
    # The same mound 30 pixels along has the same ridges 30 pixels along (away from the frame's edges).
    assert np.abs(a[:, 60:220] - b[:, 90:250]).max() < 1e-6
    assert change[:, :40].max() < 0.01          # and none far from it, where the frame is flat


def test_the_same_rings_at_two_sizes_of_frame():
    # The large mound is the small one at twice the size.
    yy, xx = np.mgrid[0:360, 0:640]
    level = 0.35 + 0.45 * np.exp(-((xx - 319.5) ** 2 + (yy - 179.5) ** 2) / (2.0 * 60.0**2))
    large = patterned(np.stack([level, level * 0.95, level * 0.9], axis=-1), 0.5)
    yy, xx = np.mgrid[0:180, 0:320]
    level = 0.35 + 0.45 * np.exp(-((xx - 159.5) ** 2 + (yy - 89.5) ** 2) / (2.0 * 30.0**2))
    small = patterned(np.stack([level, level * 0.95, level * 0.9], axis=-1), 0.5)
    halved = large.reshape(180, 2, 320, 2, 3).mean(axis=(1, 3))
    assert np.abs(halved - small).mean() < 0.01


def test_the_ridges_creep_with_speed_and_stand_still_without_it():
    frame = hill()
    still = patterned(frame, 0.5, info=FrameInfo(5, 2.0))
    assert np.array_equal(still, patterned(frame, 0.5, fps=24.0, info=FrameInfo(0, 0.0)))
    held = patterned(frame, 0.5, speed=0.0, fps=24.0, info=FrameInfo(48, 2.0))
    assert np.array_equal(held, patterned(frame, 0.5, speed=0.0, fps=24.0, info=FrameInfo(0, 0.0)))
    moved = patterned(frame, 0.5, speed=0.5, fps=24.0, info=FrameInfo(24, 1.0))
    assert np.abs(moved - still).mean() > 0.005
    # One frame on, the ridges have moved a little and nothing has jumped.
    one_on = patterned(frame, 0.5, speed=0.5, fps=24.0, info=FrameInfo(1, 1.0 / 24.0))
    assert np.abs(one_on - still).max() < 0.1


def test_at_the_top_of_its_range_it_stays_under_the_flash_limit_on_a_pan():
    assert EFFECT.flicker is False
    wide = photograph(512, 180)
    frames, out = [], []
    for i in range(48):
        frame = wide[:, 4 * i : 4 * i + 320]
        frames.append((frame * 255.0).round().astype(np.uint8))
        shown = patterned(frame, 0.6, speed=1.0, tint=1.0, fps=24.0, info=FrameInfo(i, i / 24.0))
        out.append((shown * 255.0).round().astype(np.uint8))
    assert flash.measure(out, 24.0).worst_block <= flash.LIMIT


# --- FX-24: where the ridges sit ---------------------------------------------------------------------------------


def test_texture_leaves_a_smooth_ramp_and_a_flat_frame_without_ridges():
    ramp = np.repeat(np.linspace(0.3, 1.0, 320)[None, :, None], 180, axis=0).repeat(3, axis=2)
    # Without `texture` the ramp gets ridges, as it slopes and is light enough.
    assert np.abs(patterned(ramp, 0.6) - ramp).max() > 0.02
    for radius in (0.005, 0.02, 0.04):
        assert np.abs(patterned(ramp, 0.6, radius=radius, texture=1.0) - ramp).max() < 1e-9
    flat = np.full((90, 160, 3), 0.6)
    assert np.abs(patterned(flat, 0.6, texture=1.0) - flat).max() < 1e-9
    # Half way, half of the ridges' strength is kept on the ramp.
    full, half = patterned(ramp, 0.6) - ramp, patterned(ramp, 0.6, texture=0.5) - ramp
    assert np.abs(np.abs(half).sum() / np.abs(full).sum() - 0.5) < 0.05


def test_texture_keeps_at_least_half_of_the_ridges_on_the_photographs_moss():
    # The moss mound at the lower left of docs/images/source.png (640 by 360): rows 220 to 340, columns 150 to 330.
    frame = read_image(ROOT / "docs/images/source.png").astype(np.float64) / 255.0
    moss = (slice(220, 340), slice(150, 330))
    for radius in (0.006, 0.02):
        everywhere = np.abs(patterned(frame, 0.5, radius=radius)[moss] - frame[moss]).sum()
        textured = np.abs(patterned(frame, 0.5, radius=radius, texture=1.0)[moss] - frame[moss]).sum()
        assert textured >= 0.5 * everywhere, radius


def test_ceiling_takes_the_ridges_off_the_brightest_parts():
    frame = hill()
    lightness = np.cbrt(srgb_to_linear(frame) @ LUMINANCE)
    out = patterned(frame, 0.6, ceiling=0.65)
    bright = lightness >= 0.75
    assert bright.mean() > 0.02
    assert np.abs(out - frame)[bright].max() < 1e-9
    # Below the ceiling nothing changes, and the ridges there are as before.
    low = lightness <= 0.65
    assert np.array_equal(out[low], patterned(frame, 0.6)[low])
    assert np.abs(out - frame)[low].max() > 0.05
