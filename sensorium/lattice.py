"""The whole-number lattice that the effects draw their randomness and their smooth surfaces from.

Everything here is additions, multiplications and one hash of whole numbers with every product wrapping round at
32 bits, so that a shader can make the very same numbers. `grain_hash` is the visual noise's hash, moved here
unchanged. `height` turns it into a number, and `slope` is the slope of the smooth surface that runs through those
numbers.
"""

from __future__ import annotations

import numpy as np

_M1, _M2, _M3, _M4, _M5 = (np.uint32(v) for v in (0x9E3779B1, 0x85EBCA77, 0xC2B2AE3D, 0x27D4EB2F, 0x165667B1))
_F1, _F2 = np.uint32(0x7FEB352D), np.uint32(0x846CA68B)
_S15, _S16 = np.uint32(15), np.uint32(16)


def grain_hash(cx, cy, n, seed, k) -> np.ndarray:
    """The 32-bit number for each cell. All arithmetic is on unsigned 32-bit numbers and wraps round."""
    with np.errstate(over="ignore"):
        h = (
            np.asarray(cx, np.uint32) * _M1
            ^ np.asarray(cy, np.uint32) * _M2
            ^ np.uint32(int(n) & 0xFFFFFFFF) * _M3
            ^ np.uint32(seed) * _M4
            ^ np.uint32(k) * _M5
        )
        h ^= h >> _S16
        h = h * _F1
        h ^= h >> _S15
        h = h * _F2
        h ^= h >> _S16
    return h


def height(ix, iy, n, seed, k) -> np.ndarray:
    """The hash as a number from -0.5 up to 0.5, one for each lattice point."""
    return grain_hash(ix, iy, n, seed, k).astype(np.float64) / 2.0**32 - 0.5


def _wrapped(i) -> np.ndarray:
    """Whole numbers cut to unsigned 32 bits, so that points left of or above the origin hash like the rest."""
    return np.floor(i).astype(np.int64) & 0xFFFFFFFF


def slope(u, v, n, seed, k) -> tuple[np.ndarray, np.ndarray]:
    """The slopes along `u` and along `v` of a smooth surface that passes through `height` at every whole-number
    (u, v). Between lattice points the surface is the mix of the four heights around the point, with the weight
    w(f) = f*f*f*(f*(f*6 - 15) + 10) along each axis; the slope is that mix differentiated by hand, with
    w'(f) = 30*f*f*(f*(f - 2) + 1). `a`, `b`, `c` and `d` are the heights at (iu, iv), (iu + 1, iv), (iu, iv + 1)
    and (iu + 1, iv + 1). The slopes are in height per lattice step."""
    u, v = np.asarray(u, dtype=np.float64), np.asarray(v, dtype=np.float64)
    iu, iv = _wrapped(u), _wrapped(v)
    fu, fv = u - np.floor(u), v - np.floor(v)
    iu1, iv1 = (iu + 1) & 0xFFFFFFFF, (iv + 1) & 0xFFFFFFFF
    a, b = height(iu, iv, n, seed, k), height(iu1, iv, n, seed, k)
    c, d = height(iu, iv1, n, seed, k), height(iu1, iv1, n, seed, k)
    wu, wv = fu * fu * fu * (fu * (fu * 6.0 - 15.0) + 10.0), fv * fv * fv * (fv * (fv * 6.0 - 15.0) + 10.0)
    du = 30.0 * fu * fu * (fu * (fu - 2.0) + 1.0) * ((b - a) * (1.0 - wv) + (d - c) * wv)
    dv = 30.0 * fv * fv * (fv * (fv - 2.0) + 1.0) * ((c - a) * (1.0 - wu) + (d - b) * wu)
    return du, dv
