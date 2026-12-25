"""Symmetrical texture repetition: rough textures mirror into symmetrical patterns, here as rosettes.

Built to https://effectindex.com/effects/symmetrical-texture-repetition (rough textures mirroring into symmetrical
patterns, mostly at the edge of vision) and to docs/REFERENCES.md, videos 6 and 7: rosettes and medallions made of
moss, cloth or gravel themselves, on textured things and absent from plain ones, 25 to 60 percent solid at their
second level, coming and going over seconds. Standing: described by a second model, with the sizes by eye. Every
constant below is guessed, and nobody has rated the effect.

How it works, in linear light. The frame is cut into cells round the centres of a triangular grid, each centre moved
off the grid by chance. Inside a cell that is on, the picture is read again after its angle round the cell's centre is
folded into the first half of a wedge of `2 * pi / folds`: the same distance from the centre, with the angle mirrored,
so the cell shows `folds` wedges, each the mirror image of the next. The weight of a cell's mirrored picture is 0 on
the line between two cells, so no seam shows. It is then multiplied by a gate that is 0 on plain parts of the picture
(a measure of how much the light varies over a few pixels) and by a weight that grows from the middle of the frame
toward its edges, and `solidity` says how much of the mirrored picture replaces the picture.

With `alike` above 0 the weight also falls where the light round the pixel and the light round the point it reads
differ, so that a piece of pale wall is not laid on a dark thing beside it. The light round a point is the mean, over a
box a quarter of a cell wide, of the logarithm the gate uses. One pixel's own light would hold back a rough wall as
well, and a box twice as wide cannot tell a thin trunk from the sky beside it.

What it leaves out. Nothing here depends on time: a profile's waves bring the rosettes and take them away. A rosette is
not held to a surface while the camera moves: the cells sit still on the screen. The cells are all one size and shape.
"""

from __future__ import annotations

import math

import numpy as np

from sensorium.colour import LUMINANCE, linear_to_srgb, srgb_to_linear
from sensorium.effects import Effect, FrameInfo, Param, register
from sensorium.effects.stepped_copies import place_weight
from sensorium.lattice import height as lattice_height
from sensorium.warp import grid, sample

# The height of a row of the triangular grid, in cell distances: sqrt(3) / 2.
S = math.sqrt(3.0) / 2.0
# How far, in cell distances, the second nearest centre must be further than the nearest for a cell's mirrored
# picture to carry its full weight. Guessed.
SEAM = 0.35
# The texture measure's two box sizes as parts of the height, and where the gate opens and how wide it opens.
# Guessed.
FINE, COARSE = 0.004, 0.03
GATE_LOW, GATE_WIDTH = 0.03, 0.07
# Added to the luminance before its logarithm, so that black is not at minus infinity. Guessed.
LUMINANCE_FLOOR = 0.02
# `alike`: the light round a point is averaged over this part of a cell to either side, and at 1 nothing is mirrored
# where two such averages differ by this factor. Guessed.
ROUND = 0.125
UNLIKE = 2.0


def smoothstep(q) -> np.ndarray:
    """`q * q * (3 - 2 * q)` on `q` held to 0 to 1."""
    q = np.clip(q, 0.0, 1.0)
    return q * q * (3.0 - 2.0 * q)


def _h(i, j, seed: int, k: int) -> np.ndarray:
    """The lattice's number from -0.5 to 0.5 for the cell named (i, j), with the stream number `k`."""
    return lattice_height(np.asarray(i, np.int64) & 0xFFFFFFFF, np.asarray(j, np.int64) & 0xFFFFFFFF, 0, seed, k)


def _round(x) -> np.ndarray:
    return np.floor(np.asarray(x, dtype=np.float64) + 0.5).astype(np.int64)


def centres(u, v, seed: int, scatter: float):
    """The nearest centre of each point (u, v), in cell distances.

    The grid is triangular: the centre named (i, j) lies at `(i + 0.5 * (j mod 2) + scatter * H(i, j, 1),
    j * S + scatter * H(i, j, 2))`. The nearest is looked for among the nine with `j` within 1 of `round(v / S)`
    and, for each such `j`, `i` within 1 of `round(u - 0.5 * (j mod 2))`. Returns `(cu, cv, i, j, d1, d2)`: the
    nearest centre's place and name, the distance to it, and the distance to the second nearest of the nine.
    """
    u, v = np.asarray(u, dtype=np.float64), np.asarray(v, dtype=np.float64)
    j0 = _round(v / S)
    d1 = np.full(u.shape, np.inf)
    d2 = np.full(u.shape, np.inf)
    cu = np.zeros(u.shape)
    cv = np.zeros(u.shape)
    bi = np.zeros(u.shape, np.int64)
    bj = np.zeros(u.shape, np.int64)
    for dj in (-1, 0, 1):
        j = j0 + dj
        i0 = _round(u - 0.5 * (j % 2))
        for di in (-1, 0, 1):
            i = i0 + di
            pu = i + 0.5 * (j % 2) + scatter * _h(i, j, seed, 1)
            pv = j * S + scatter * _h(i, j, seed, 2)
            d = np.hypot(u - pu, v - pv)
            nearer = d < d1
            d2 = np.where(nearer, d1, np.minimum(d2, d))
            d1 = np.where(nearer, d, d1)
            cu, cv = np.where(nearer, pu, cu), np.where(nearer, pv, cv)
            bi, bj = np.where(nearer, i, bi), np.where(nearer, j, bj)
    return cu, cv, bi, bj, d1, d2


def cell_on(i, j, seed: int, share: float) -> np.ndarray:
    """1.0 for a cell that mirrors and 0.0 for one that leaves the picture alone: `H(i, j, 3) + 0.5 < share`."""
    return (_h(i, j, seed, 3) + 0.5 < share).astype(np.float64)


def cell_turn(i, j, seed: int, spin: float) -> np.ndarray:
    """How far each cell's mirror line is turned, in radians."""
    return spin * (_h(i, j, seed, 4) + 0.5) * 2.0 * math.pi


def fold(du, dv, turn, n: int):
    """The point (du, dv), from a cell's centre, with its angle mirrored into the first half wedge.

    The wedges are `a = 2 * pi / n` wide and start at the angle `turn`. The result is the same distance from the
    centre, at the angle `min(m, a - m) + turn`, where `m` is the point's angle from `turn` taken modulo `a`.
    """
    du, dv = np.asarray(du, dtype=np.float64), np.asarray(dv, dtype=np.float64)
    r = np.hypot(du, dv)
    a = 2.0 * math.pi / n
    m = np.mod(np.arctan2(dv, du) - turn, a)
    t = np.minimum(m, a - m) + turn
    return r * np.cos(t), r * np.sin(t)


def cell_weight(d1, d2, on) -> np.ndarray:
    """`on * smoothstep((d2 - d1) / SEAM)`, and exactly 0 where `d2 - d1` is under 1e-6: 0 on the line between two
    cells and everywhere in a cell that is off."""
    gap = np.asarray(d2) - np.asarray(d1)
    return np.where(gap < 1e-6, 0.0, on * smoothstep(gap / SEAM))


def box(a: np.ndarray, k: int) -> np.ndarray:
    """The mean over the square of `2 * k + 1` pixels a side round each pixel, with the edge repeated."""
    n = 2 * k + 1
    out = a
    for axis in (0, 1):
        pad = [(0, 0)] * out.ndim
        pad[axis] = (k + 1, k)
        total = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis)
        size = out.shape[axis]
        out = (np.take(total, np.arange(n, n + size), axis=axis) - np.take(total, np.arange(0, size), axis=axis)) / n
    return out


def texture_gate(luminance: np.ndarray, height: int) -> np.ndarray:
    """0 on plain parts of the picture and 1 on rough ones, from the relative luminance (linear light).

    With `g = log(L + 0.02)`, the measure of texture is `T = box(abs(g - box(g, kf)), kc)`, the mean over a wider
    square of how far the light is from its mean over a small one. `kf` is `0.004` and `kc` is `0.03` of the height
    in pixels, each at least 1. The gate is `smoothstep((T - 0.03) / 0.07)`.
    """
    kf = max(1, int(round(FINE * height)))
    kc = max(1, int(round(COARSE * height)))
    g = np.log(luminance + LUMINANCE_FLOOR)
    t = box(np.abs(g - box(g, kf)), kc)
    return smoothstep((t - GATE_LOW) / GATE_WIDTH)


def light_round(luminance: np.ndarray, scale: float) -> np.ndarray:
    """The mean of `log(L + 0.02)` over the box round each pixel that reaches an eighth of a cell, and at least one
    pixel, to either side. `scale` is the cell in pixels."""
    return box(np.log(luminance + LUMINANCE_FLOOR), max(1, int(round(ROUND * scale))))


def likeness(apart: np.ndarray, alike: float) -> np.ndarray:
    """1 where the light round two points is the same, falling to 0 where its logarithms differ by `log(2) / alike`."""
    return 1.0 - smoothstep(alike * np.abs(apart) / math.log(UNLIKE))


def fold_count(folds: float) -> int:
    """The nearest whole number of folds (a half rounds up)."""
    return int(math.floor(folds + 0.5))


@register
class SymmetricalTextureRepetition(Effect):
    name = "symmetrical-texture-repetition"
    title = "Mirrored textures"
    index_entry = True
    flicker = False
    built_to = (
        "https://effectindex.com/effects/symmetrical-texture-repetition and docs/REFERENCES.md, videos 6 and 7 "
        "(described by a second model, sizes by eye)"
    )
    summary = "Rough textures in the picture are mirrored into rosettes, one round each centre of a loose grid of cells."
    params = (
        Param(
            "solidity",
            0.0,
            1.0,
            0.0,
            "At the middle of a cell, the part of the picture that its mirrored self replaces. Raising it makes "
            "the rosettes more solid.",
            strength=True,
        ),
        Param(
            "cell",
            0.04,
            0.6,
            0.15,
            "The distance between the centres of neighbouring cells, as a part of the picture's height. Raising "
            "it makes fewer, larger rosettes.",
        ),
        Param(
            "folds",
            2.0,
            16.0,
            6.0,
            "How many times a cell repeats round its centre, read as the nearest whole number. Each repeat is a "
            "wedge and its mirror image. Raising it makes narrower wedges.",
        ),
        Param(
            "share",
            0.0,
            1.0,
            0.5,
            "The part of the cells that mirror. The others leave the picture alone. Raising it fills more of the "
            "picture with rosettes.",
        ),
        Param(
            "scatter",
            0.0,
            0.4,
            0.4,
            "How far the centres are moved off a regular grid, in cell distances: each of a centre's two "
            "coordinates by up to half of this. Raising it makes the cells less regular.",
        ),
        Param(
            "spin",
            0.0,
            1.0,
            1.0,
            "How far each cell's mirror line is turned by chance. At 0 every cell's first mirror line points "
            "right. At 1 it may point anywhere.",
        ),
        Param(
            "texture",
            0.0,
            1.0,
            1.0,
            "How far the effect keeps to the textured parts of the picture. At 0 it is everywhere. At 1 a plain "
            "part is left alone.",
        ),
        Param(
            "outward",
            0.0,
            1.0,
            0.0,
            "How far the effect keeps away from the middle of the frame. At 0 it is everywhere. At 1 there is "
            "none at the centre and all of it at the edges.",
        ),
        Param(
            "alike",
            0.0,
            1.0,
            0.0,
            "How far a cell keeps from mirroring light things onto dark ones and dark onto light. At 0 it mirrors "
            "whatever is there. At 1 nothing is mirrored between places whose light differs by a factor of two.",
        ),
    )

    def __init__(self, context):
        super().__init__(context)
        self.seed = int(context.rng.integers(0, 2**31))

    def apply(self, frame: np.ndarray, values: dict[str, float], info: FrameInfo) -> np.ndarray:
        solidity = values["solidity"]
        if solidity == 0.0:
            return frame
        height, width = frame.shape[:2]
        cell, texture, outward = values["cell"], values["texture"], values["outward"]
        alike = values["alike"]
        n = fold_count(values["folds"])
        x, y = grid(height, width)
        scale = cell * height
        u = (x - (width - 1) / 2.0) / scale
        v = (y - (height - 1) / 2.0) / scale
        cu, cv, i, j, d1, d2 = centres(u, v, self.seed, values["scatter"])
        weight = cell_weight(d1, d2, cell_on(i, j, self.seed, values["share"]))
        linear = srgb_to_linear(frame)
        if texture > 0.0:
            gate = texture_gate(linear @ LUMINANCE, height)
            weight = weight * (1.0 - texture * (1.0 - gate))
        if outward > 0.0:
            weight = weight * (1.0 - outward * place_weight(height, width, 1.0))
        mix = solidity * weight
        # Only pixels that take some of the mirrored picture read it. The rest keep their own value exactly.
        moving = mix > 0.0
        if not moving.any():
            return frame
        fu, fv = fold(
            (u - cu)[moving], (v - cv)[moving], cell_turn(i, j, self.seed, values["spin"])[moving], n
        )
        sx = (cu[moving] + fu) * scale + (width - 1) / 2.0
        sy = (cv[moving] + fv) * scale + (height - 1) / 2.0
        mirrored = sample(linear, sx, sy, edge="mirror")
        m = mix[moving][:, None]
        if alike > 0.0:
            around = light_round(linear @ LUMINANCE, scale)
            there = sample(around[:, :, None], sx, sy, edge="mirror")[:, 0]
            m = m * likeness(around[moving] - there, alike)[:, None]
        out = frame.copy()
        out[moving] = np.clip(linear_to_srgb((1.0 - m) * linear[moving] + m * mirrored), 0.0, 1.0)
        return out
