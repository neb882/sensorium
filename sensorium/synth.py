"""Synthetic test pictures. They are made by this code alone, show no people and copy nothing.

Each is built from whole-number arithmetic and a few sines, then rounded to 8 bits, so that every machine
makes the same pixels. `tests/golden/inputs.json` holds their hashes.
"""

from __future__ import annotations

import numpy as np


def _grid(width: int, height: int) -> tuple[np.ndarray, np.ndarray]:
    y, x = np.mgrid[0:height, 0:width]
    return x.astype(np.float64), y.astype(np.float64)


def _to_uint8(picture: np.ndarray) -> np.ndarray:
    return np.rint(np.clip(picture, 0.0, 1.0) * 255.0).astype(np.uint8)


def _speckle(width: int, height: int, salt: int) -> np.ndarray:
    """Per-pixel noise from 0 to 1 out of whole-number arithmetic, the same on every machine."""
    y, x = np.mgrid[0:height, 0:width].astype(np.uint64)
    h = x * np.uint64(73856093) ^ y * np.uint64(19349663) ^ np.uint64(salt) * np.uint64(83492791)
    h = (h ^ (h >> np.uint64(13))) * np.uint64(1274126177)
    h = h ^ (h >> np.uint64(16))
    return (h & np.uint64(0xFFFF)).astype(np.float64) / 65535.0


def _hsv(h: np.ndarray, s: np.ndarray, v: np.ndarray) -> np.ndarray:
    k = (np.stack([np.full_like(h, 5.0), np.full_like(h, 3.0), np.full_like(h, 1.0)], axis=-1) + h[..., None] * 6) % 6
    return v[..., None] - (v * s)[..., None] * np.clip(np.minimum(k, 4 - k), 0, 1)


def chart(width: int = 256, height: int = 192) -> np.ndarray:
    """A colour chart: hue runs left to right. From the top: a band going from grey to full colour, a band
    going from full colour to black, six flat patches of half-strength colour, and a grey ramp."""
    x, y = _grid(width, height)
    hue = x / width
    band = height // 3
    picture = np.zeros((height, width, 3))
    top = y < band
    middle = (y >= band) & (y < 2 * band)
    picture[top] = _hsv(hue, y / band, np.full_like(x, 0.8))[top]
    picture[middle] = _hsv(hue, np.ones_like(x), 1 - (y - band) / band)[middle]
    patch_top, ramp_top = 2 * band, height - band // 3
    patches = (y >= patch_top) & (y < ramp_top)
    patch_hue = np.floor(x * 6 / width) / 6
    picture[patches] = _hsv(patch_hue, np.full_like(x, 0.5), np.full_like(x, 0.7))[patches]
    ramp = y >= ramp_top
    picture[ramp] = np.repeat((x / (width - 1))[..., None], 3, axis=-1)[ramp]
    return _to_uint8(picture)


def scene(width: int = 256, height: int = 192) -> np.ndarray:
    """A drawn landscape: a sky that pales toward the horizon, a sun, two ridges of hills, a striped field
    with speckle, and a chequered path. It has soft gradients, hard edges, fine texture and flat areas."""
    x, y = _grid(width, height)
    u, v = x / width, y / height
    sky_mix = np.clip(v / 0.6, 0, 1)[..., None]
    picture = (1 - sky_mix) * np.array([0.25, 0.45, 0.80]) + sky_mix * np.array([0.80, 0.85, 0.90])
    sun = np.hypot(x - 0.75 * width, y - 0.22 * height) < 0.07 * height
    picture[sun] = [1.0, 0.92, 0.55]
    far = v > 0.50 + 0.06 * np.sin(u * 9.0) + 0.03 * np.sin(u * 23.0 + 1.0)
    picture[far] = [0.35, 0.45, 0.55]
    near = v > 0.62 + 0.05 * np.sin(u * 5.0 + 2.0) + 0.02 * np.sin(u * 31.0)
    picture[near] = [0.25, 0.42, 0.22]
    field = v > 0.74
    stripes = 0.5 + 0.5 * np.sin((u - 0.5) * 60.0 / np.maximum(v - 0.5, 0.1))
    grain = _speckle(width, height, 1)
    green = np.stack([0.30 + 0.15 * stripes, 0.50 + 0.20 * stripes, 0.15 + 0.05 * stripes], axis=-1)
    picture[field] = (green * (0.85 + 0.30 * grain[..., None]))[field]
    path = field & (np.abs(u - 0.3 - 0.4 * (v - 0.74)) < 0.05 + 0.25 * (v - 0.74))
    squares = (np.floor(u * 40) + np.floor(v * 60)) % 2
    picture[path] = np.where(squares[..., None] > 0, [0.75, 0.70, 0.60], [0.45, 0.40, 0.35])[path]
    return _to_uint8(picture)


def disc(frames: int = 24, width: int = 160, height: int = 120) -> list[np.ndarray]:
    """A clip: a bright disc goes once round a circle over a dark speckled ground. For effects that depend on
    movement and on earlier frames."""
    x, y = _grid(width, height)
    ground = 0.10 + 0.08 * _speckle(width, height, 2)
    out = []
    for index in range(frames):
        angle = 2 * np.pi * index / frames
        cx = width / 2 + 0.3 * width * np.cos(angle)
        cy = height / 2 + 0.3 * height * np.sin(angle)
        picture = np.repeat(ground[..., None], 3, axis=-1) * np.array([0.8, 0.9, 1.2])
        picture[np.hypot(x - cx, y - cy) < 0.08 * height] = [1.0, 0.85, 0.30]
        out.append(_to_uint8(picture))
    return out


PICTURES = {"chart": chart, "scene": scene}
CLIPS = {"disc": disc}
