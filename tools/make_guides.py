"""Guide pictures made in code, for `dream_try.py --guide`: the four families of pattern that Klüver sorted
reports of geometry into in 1926 (lattices, cobwebs, tunnels, spirals), and a plain set of stripes.

usage: make_guides.py OUT_FOLDER [--size 224] [--colour]

Each is a square PNG, the same bytes every time. It needs only NumPy and Pillow. Not part of the sensorium
package and not run by the test suite. Every figure in it (how many cells, arms and rings) is guessed: the
pictures are here to give a network's features something to be pushed toward, and stand for no report.

  lattice.png   a honeycomb of hexagonal cells, 9 across
  checks.png    a chessboard, 8 by 8
  cobweb.png    12 spokes crossed by rings that crowd toward the centre
  tunnel.png    rings alone, crowding toward the centre
  spiral.png    6 arms of a logarithmic spiral
  stripes.png   slanted stripes, 10 across

A pattern is first a number from 0 to 1 at each pixel (0 on a line, 1 between lines). Without --colour that
number is the grey level. With --colour the hue also turns once round the colour circle, across the picture
for the lattice, the checks and the stripes and round the centre for the other three, at full saturation, with
the number as the brightness.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def _line(distance: np.ndarray, width: float) -> np.ndarray:
    """0 on a line and 1 away from it: `distance` is how far a pixel is from the nearest line, `width` the
    distance at which the line has faded out."""
    return np.clip(distance / width, 0.0, 1.0)


def _wave(phase: np.ndarray) -> np.ndarray:
    """Distance from the nearest whole number, 0 to 0.5: lines lie where `phase` is whole."""
    return np.abs(phase - np.round(phase))


def patterns(size: int) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    """For each name: the pattern, 0 to 1, and the turn of hue, 0 to 1, both `size` by `size`."""
    y, x = np.mgrid[0:size, 0:size]
    u = (x + 0.5) / size - 0.5
    v = (y + 0.5) / size - 0.5
    r = np.hypot(u, v) + 1e-9
    turn = np.arctan2(v, u) / (2 * np.pi) + 0.5
    across = u + 0.5
    # Rings crowd toward the centre: a ring lies where log2 of the radius, times 3, is whole.
    depth = 3.0 * np.log2(r * 2 + 1e-9)

    # A honeycomb: the distance to the nearest cell centre against the distance to the second nearest. The
    # centres are a triangular grid.
    cells = 9.0
    px, py = u * cells, v * cells / (np.sqrt(3) / 2)
    row = np.round(py)
    best = np.full(u.shape, np.inf)
    second = np.full(u.shape, np.inf)
    for dr in (-1, 0, 1):
        rr = row + dr
        cx = np.round(px - 0.5 * (rr % 2)) + 0.5 * (rr % 2)
        for dc in (-1, 0, 1):
            d = np.hypot(px - (cx + dc), (py - rr) * (np.sqrt(3) / 2))
            second = np.where(d < best, best, np.minimum(second, d))
            best = np.minimum(best, d)
    lattice = _line((second - best) / 2, 0.06)

    checks = ((np.floor(across * 8) + np.floor((v + 0.5) * 8)) % 2).astype(np.float64)
    spokes = _line(_wave(turn * 12) * r * 2 * np.pi / 12 * 2, 0.012)
    rings = _line(_wave(depth) * r, 0.012)
    spiral = _line(_wave(turn * 6 + depth * 0.75) * r, 0.02)
    stripes = _line(_wave((u + v) * 10) / 10, 0.012)
    return {
        "lattice": (lattice, across),
        "checks": (checks, across),
        "cobweb": (np.minimum(spokes, rings), turn),
        "tunnel": (rings, turn),
        "spiral": (spiral, turn),
        "stripes": (stripes, across),
    }


def picture(pattern: np.ndarray, hue: np.ndarray, colour: bool) -> np.ndarray:
    if not colour:
        return np.repeat(np.round(pattern * 255).astype(np.uint8)[:, :, None], 3, axis=2)
    # Hue to red, green and blue at full saturation, by the six ramps of the colour circle.
    h = (hue % 1.0) * 6.0
    ramps = [np.clip(np.abs(((h + shift) % 6.0) - 3.0) - 1.0, 0.0, 1.0) for shift in (0.0, 4.0, 2.0)]
    return np.round(np.stack(ramps, axis=2) * pattern[:, :, None] * 255).astype(np.uint8)


def main() -> None:
    parser = argparse.ArgumentParser(description="Guide pictures made in code for dream_try.py --guide.")
    parser.add_argument("out", type=Path)
    parser.add_argument("--size", type=int, default=224)
    parser.add_argument("--colour", action="store_true")
    args = parser.parse_args()
    if args.size < 32:
        parser.error("--size is at least 32")
    args.out.mkdir(parents=True, exist_ok=True)
    for name, (pattern, hue) in patterns(args.size).items():
        Image.fromarray(picture(pattern, hue, args.colour), "RGB").save(args.out / f"{name}.png")
        print(args.out / f"{name}.png")


if __name__ == "__main__":
    main()
