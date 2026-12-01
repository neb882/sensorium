"""Colour conversions. Frames are sRGB-encoded; an effect that needs linear light converts and converts back."""

from __future__ import annotations

import numpy as np

# How much each of red, green and blue adds to luminance, in linear light (the sRGB standard's own weights).
LUMINANCE = np.array([0.2126, 0.7152, 0.0722])


def srgb_to_linear(srgb: np.ndarray) -> np.ndarray:
    srgb = np.asarray(srgb, dtype=np.float64)
    low = srgb / 12.92
    high = ((np.maximum(srgb, 0.04045) + 0.055) / 1.055) ** 2.4
    return np.where(srgb <= 0.04045, low, high)


def linear_to_srgb(linear: np.ndarray) -> np.ndarray:
    linear = np.asarray(linear, dtype=np.float64)
    low = linear * 12.92
    high = 1.055 * np.maximum(linear, 0.0031308) ** (1 / 2.4) - 0.055
    return np.where(linear <= 0.0031308, low, high)
