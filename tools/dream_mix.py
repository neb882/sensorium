"""Mix weights and linear-light blending for `tools/dream_clip.py`.

Kept separate from `dream_clip.py` so the project's tests can import it with NumPy alone, without PyTorch or
OpenCV. Not part of the `sensorium` package.
"""

from __future__ import annotations

import math

import numpy as np

MIN_SWELL_PERIOD = 2.0
MIN_GUIDE_PIXELS = 32


def parse_swell(text: str | None) -> tuple[float, float] | None:
    """Parse 'PERIOD,DEPTH' into (period, depth), refusing periods under 2 seconds or negative depth."""
    if text is None:
        return None
    parts = text.split(",")
    if len(parts) != 2:
        raise ValueError(f"--swell is PERIOD,DEPTH (like 6,0.1), not {text!r}")
    try:
        period, depth = float(parts[0]), float(parts[1])
    except ValueError:
        raise ValueError(f"--swell is PERIOD,DEPTH (two numbers), not {text!r}") from None
    if not (math.isfinite(period) and math.isfinite(depth)):
        raise ValueError(f"--swell values must be finite, not {text!r}")
    if period < MIN_SWELL_PERIOD:
        raise ValueError(f"--swell period must be at least {MIN_SWELL_PERIOD:g} seconds, not {period:g}")
    if depth < 0.0:
        raise ValueError(f"--swell depth must be 0 or above, not {depth:g}")
    return period, depth


def weights(
    count: int,
    mix: float = 1.0,
    fps: float = 24.0,
    rise: float = 0.0,
    swell: tuple[float, float] | None = None,
) -> np.ndarray:
    """The dreamed frame's share (0 to 1) at each of `count` frames.

    At `mix` 0 every weight is 0. With `rise` above 0 the base share climbs from 0 to `mix` over the first
    `rise` seconds along the smooth step q*q*(3 - 2*q) (0.15625 a quarter of the way, 0.5 half way). With
    `swell = (period, depth)` the share also rises and falls by `depth` round that base along a sine of
    `period` seconds, held to 0 to 1; periods under 2 seconds are refused.
    """
    if count < 0:
        raise ValueError(f"count must be 0 or above, not {count}")
    if not math.isfinite(mix) or mix < 0.0 or mix > 1.0:
        raise ValueError(f"--mix must be between 0 and 1, not {mix}")
    if not math.isfinite(fps) or fps <= 0.0:
        raise ValueError(f"--fps must be above 0, not {fps}")
    if not math.isfinite(rise) or rise < 0.0:
        raise ValueError(f"--rise must be 0 or above, not {rise}")
    if swell is not None:
        period, depth = swell
        if not (math.isfinite(period) and math.isfinite(depth)):
            raise ValueError(f"--swell values must be finite, not {swell!r}")
        if period < MIN_SWELL_PERIOD:
            raise ValueError(f"--swell period must be at least {MIN_SWELL_PERIOD:g} seconds, not {period:g}")
        if depth < 0.0:
            raise ValueError(f"--swell depth must be 0 or above, not {depth:g}")

    if count == 0 or mix == 0.0:
        return np.zeros(count, dtype=np.float64)

    seconds = np.arange(count, dtype=np.float64) / fps
    if rise > 0.0:
        q = np.minimum(seconds / rise, 1.0)
        base = mix * (q * q * (3.0 - 2.0 * q))
    else:
        base = np.full(count, mix, dtype=np.float64)

    if swell is None:
        return np.clip(base, 0.0, 1.0)
    period, depth = swell
    return np.clip(base + depth * np.sin(2.0 * np.pi * seconds / period), 0.0, 1.0)


def guide_dimensions(frame_height: int, guide_width: int, guide_height: int, guide_size: float) -> tuple[int, int]:
    """Target (width, height) in pixels for a guide whose repeat is `guide_size` of `frame_height`."""
    if not math.isfinite(guide_size) or guide_size <= 0.0:
        raise ValueError(f"--guide-size must be above 0, not {guide_size}")
    if frame_height <= 0 or guide_width <= 0 or guide_height <= 0:
        raise ValueError("picture dimensions must be above 0")
    height = max(MIN_GUIDE_PIXELS, round(frame_height * guide_size))
    width = max(MIN_GUIDE_PIXELS, round(height * guide_width / guide_height))
    return width, height


def _srgb_to_linear(srgb: np.ndarray) -> np.ndarray:
    srgb = np.asarray(srgb, dtype=np.float64)
    low = srgb / 12.92
    high = ((np.maximum(srgb, 0.04045) + 0.055) / 1.055) ** 2.4
    return np.where(srgb <= 0.04045, low, high)


def _linear_to_srgb(linear: np.ndarray) -> np.ndarray:
    linear = np.asarray(linear, dtype=np.float64)
    low = linear * 12.92
    high = 1.055 * np.maximum(linear, 0.0031308) ** (1.0 / 2.4) - 0.055
    return np.where(linear <= 0.0031308, low, high)


def mix_linear(frame_in: np.ndarray, dreamed: np.ndarray, share: float) -> np.ndarray:
    """Mix `frame_in` and `dreamed` (sRGB floats 0 to 1) in linear light by `share` (0 to 1)."""
    if share <= 0.0:
        return np.asarray(frame_in, dtype=np.float32).copy()
    if share >= 1.0:
        return np.asarray(dreamed, dtype=np.float32).copy()
    mixed = (1.0 - share) * _srgb_to_linear(frame_in) + share * _srgb_to_linear(dreamed)
    return np.clip(_linear_to_srgb(np.clip(mixed, 0.0, 1.0)), 0.0, 1.0).astype(np.float32)
