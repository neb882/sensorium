"""Series of block luminance and what sensorium.flash makes of them, as JSON, for the browser tests of the page's
flash counter (WB-09). Every series is made here, at test time, and none is committed.

A case is a clip of frames, each frame a grid of 18 by 32 blocks. Many blocks of a case hold the same series, so a
case gives K series of n values and a `map` that says which series each of the 576 blocks has (rows first). It gives:

    times          the second of each frame
    series         K lists of n numbers: the output's luminance
    input          K lists of n numbers: the input's luminance (a flat 0.5 unless the case says)
    map            576 numbers from 0 to K - 1
    directions     K lists of n numbers: +1 where the output's series rises across the threshold, -1 where it falls, 0
                   elsewhere (the swings of sensorium.flash.swings, with the direction a plain loop gives them)
    input_directions   the same for the input
    whole          n numbers: the same for the mean of all blocks of the output
    window         per frame, for the window that ends at it (the frames whose second is after its second less 1, plus a
                   billionth): the most flashes of any area window (each 6 by 11 window's 17 most-flashing blocks,
                   found here by sorting every window), the most flashes of any block, the part of the blocks over
                   LIMIT, and the whole frame's flashes; and the same for the swings the output made that the input did not make in the
                   same direction at that frame ("added", no whole frame)
    prefix         per frame, `sensorium.flash.count(luminance[: k + 1], times=times[: k + 1])` of the output
    added_prefix   the most of `window.added` over the frames up to k

    flash_series.py        prints {"cases": [...]}
"""

import json
import sys

import numpy as np

from sensorium import flash

ROWS, COLS = flash.GRID
BLOCKS = ROWS * COLS


def toggle(times, cycles, low=0.25, high=0.5, phase=0.0):
    """A value that steps between `low` and `high`, `cycles` full cycles a second (`2 * cycles` swings a second)."""
    return np.array([low + (high - low) * (np.floor((t + phase) * 2 * cycles + 1e-9) % 2) for t in times])


def plain_directions(series):
    """The swings of one series in a plain loop, as +1 (a rise) and -1 (a fall): `plain_swings` of tests/test_flash.py."""
    out = [0] * len(series)
    if not len(series):
        return out
    direction, pivot, high, low = 0, series[0], series[0], series[0]
    for i, v in enumerate(series):
        if direction == 0:
            high, low = max(high, v), min(low, v)
            if v - low >= flash.THRESHOLD and low < flash.DARK:
                direction, pivot, out[i] = 1, v, 1
            elif high - v >= flash.THRESHOLD and v < flash.DARK:
                direction, pivot, out[i] = -1, v, -1
        elif direction == 1:
            if v > pivot:
                pivot = v
            elif pivot - v >= flash.THRESHOLD and v < flash.DARK:
                direction, pivot, out[i] = -1, v, -1
        else:
            if v < pivot:
                pivot = v
            elif v - pivot >= flash.THRESHOLD and pivot < flash.DARK:
                direction, pivot, out[i] = 1, v, 1
    return out


def sorted_area(swing_counts):
    """The most swings of any area window: each window's AREA_RANK-th largest count, by sorting the blocks of every
    window at every position (the package finds it another way, `flash._areas`)."""
    grid = np.asarray(swing_counts).reshape(ROWS, COLS)
    high, wide = flash.AREA_WINDOW
    windows = np.lib.stride_tricks.sliding_window_view(grid, (high, wide)).reshape(ROWS - high + 1, COLS - wide + 1, -1)
    return int(np.sort(windows, axis=-1)[..., -flash.AREA_RANK].max())


def window_figures(flags, times, whole=None):
    """For each frame k, the figures of the window that ends at it, from `flags` (frames by blocks, 1 where a swing
    was completed) and, for the whole frame, `whole` (frames, the same)."""
    times = np.asarray(times)
    figures = []
    for k in range(len(times)):
        inside = [j for j in range(k + 1) if times[j] > times[k] - 1 + 1e-9]
        swung = flags[inside].sum(axis=0)
        flashes = swung / 2
        figure = {"worst_area": sorted_area(swung) / 2, "worst_block": float(flashes.max()), "share": float((flashes > flash.LIMIT).mean())}
        if whole is not None:
            figure["whole_frame"] = float(np.asarray(whole)[inside].sum() / 2)
        figures.append(figure)
    return figures


def make_case(name, times, series, mapping, input_series=None):
    """`series` is K by n. The block grid of frame k holds series[mapping[block]][k]."""
    times = np.asarray(times, dtype=np.float64)
    series = np.asarray(series, dtype=np.float64)
    mapping = np.asarray(mapping)
    n = len(times)
    assert series.shape[1] == n and mapping.shape == (BLOCKS,)
    if input_series is None:
        input_series = np.full_like(series, 0.5)
    input_series = np.asarray(input_series, dtype=np.float64)
    directions = np.array([plain_directions(list(s)) for s in series])
    input_directions = np.array([plain_directions(list(s)) for s in input_series])
    # The package's own `swings` says where the swings are; the plain loop gives their direction.
    package = flash.swings(series.T)
    assert (package == (directions.T != 0)).all(), name
    luminance = np.ascontiguousarray(series[mapping].T.reshape(n, ROWS, COLS))  # frames by rows by columns, in the order `measure` makes
    whole = flash.swings(luminance.mean(axis=(1, 2)))
    whole_directions = plain_directions(list(luminance.mean(axis=(1, 2))))
    assert (whole == (np.array(whole_directions) != 0)).all(), name

    out_flags = (directions[mapping].T != 0).astype(np.int64)  # frames by blocks
    in_directions = input_directions[mapping].T
    added_flags = ((directions[mapping].T != 0) & (in_directions != directions[mapping].T)).astype(np.int64)
    window = [
        {"output": o, "added": a}
        for o, a in zip(window_figures(out_flags, times, (np.array(whole_directions) != 0).astype(np.int64)), window_figures(added_flags, times))
    ]
    prefix = []
    for k in range(n):
        c = flash.count(luminance[: k + 1], times=times[: k + 1])
        prefix.append(
            {
                "frames": c.frames,
                "worst_area": c.worst_area,
                "worst_block": c.worst_block,
                "worst_share": c.worst_share,
                "whole_frame": c.whole_frame,
                "over": bool(c.over),
                "over_area": bool(c.over_area),
            }
        )
    added_prefix = []
    most_area = most_block = most_share = 0.0
    for figure in window:
        most_area = max(most_area, figure["added"]["worst_area"])
        most_block = max(most_block, figure["added"]["worst_block"])
        most_share = max(most_share, figure["added"]["share"])
        added_prefix.append({"worst_area": most_area, "worst_block": most_block, "worst_share": most_share})
    return {
        "name": name,
        "times": times.tolist(),
        "series": series.tolist(),
        "input": input_series.tolist(),
        "map": mapping.tolist(),
        "directions": directions.tolist(),
        "input_directions": input_directions.tolist(),
        "whole": whole_directions,
        "window": window,
        "prefix": prefix,
        "added_prefix": added_prefix,
    }


def everywhere(k=1):
    return np.zeros(BLOCKS, dtype=int)


def cases():
    out = []
    rng = np.random.default_rng(2026)
    steady = lambda fps, seconds: np.arange(round(seconds * fps)) / fps  # noqa: E731

    # A flat field that steps between two greys, 1, 2, 4 and 6 times a second.
    for cycles in (1, 2, 4, 6):
        t = steady(24, 3)
        out.append(make_case(f"flat-{cycles}", t, [toggle(t, cycles)], everywhere()))
    t = steady(30, 3)
    out.append(make_case("flat-3-at-30", t, [toggle(t, 3)], everywhere()))

    # One block alone, at 6 times a second.
    t = steady(24, 3)
    lone = everywhere()
    lone[7 * COLS + 11] = 1
    out.append(make_case("one-block", t, [np.full(len(t), 0.25), toggle(t, 6)], lone))

    # Slow ramps that cross 0.1 without turning back, one for each kind of block.
    t = steady(24, 4)
    n = len(t)
    ramps = [
        np.linspace(0.0, 0.5, n),  # up, crosses 0.1 once
        np.linspace(0.6, 0.0, n),  # down
        np.linspace(0.0, 1.0, n),  # up through 0.8
        np.concatenate([np.linspace(0.0, 0.5, n // 2), np.linspace(0.5, 0.0, n - n // 2)]),  # up then down: two swings
        np.linspace(0.0, 0.09, n),  # never 0.1
        np.linspace(0.9, 1.0, n),  # bright, tiny
    ]
    out.append(make_case("ramps", t, ramps, np.arange(BLOCKS) % len(ramps)))

    # Levels above 0.8, where nothing counts, and one that dips under it.
    t = steady(24, 3)
    out.append(
        make_case(
            "above-0.8",
            t,
            [toggle(t, 6, 0.85, 0.95), toggle(t, 6, 0.75, 0.95), toggle(t, 6, 0.9, 1.0), toggle(t, 6, 0.79, 0.95)],
            np.arange(BLOCKS) % 4,
        )
    )

    # A fall to exactly 0.8 and to just under it, on single blocks and on all of them (the mean of 576 equal numbers).
    just_under = float(np.nextafter(0.8, 0))
    t = steady(24, 3)
    out.append(make_case("to-exactly-0.8", t, [toggle(t, 6, 0.8, 1.0)], everywhere()))
    out.append(make_case("to-just-under-0.8", t, [toggle(t, 6, just_under, 1.0)], everywhere()))
    out.append(
        make_case(
            "mixed-0.8",
            t,
            [toggle(t, 6, 0.8, 1.0), toggle(t, 6, just_under, 1.0), toggle(t, 6, 0.8, 0.9), toggle(t, 6, 0.7, 0.9)],
            np.arange(BLOCKS) % 4,
        )
    )
    # A rise to exactly 0.1 from 0, and one a step short of it.
    out.append(
        make_case(
            "to-exactly-0.1",
            t,
            [toggle(t, 4, 0.0, 0.1), toggle(t, 4, 0.0, float(np.nextafter(0.1, 0))), toggle(t, 4, 0.5, 0.6)],
            np.arange(BLOCKS) % 3,
        )
    )

    # Frames at uneven times, with gaps where frames were skipped, and two frames at one second (a redraw).
    base = steady(24, 4)
    keep = rng.random(len(base)) > 0.35
    keep[0] = True
    gaps = base[keep] + rng.uniform(0, 0.02, keep.sum())
    gaps = np.maximum.accumulate(gaps)
    out.append(make_case("uneven-gaps", gaps, [toggle(gaps, 4), toggle(gaps, 2, 0.1, 0.4, 0.1)], np.arange(BLOCKS) % 2))
    redraws = np.sort(np.concatenate([steady(12, 3), steady(12, 3)[::3]]))
    out.append(make_case("redraws", redraws, [toggle(redraws, 3)], everywhere()))
    sparse = np.array([0.0, 0.3, 0.7, 1.0, 1.0 + 1e-10, 1.4, 2.5, 2.6, 2.7, 5.0])
    out.append(make_case("sparse", sparse, [np.array([0.2, 0.5, 0.2, 0.5, 0.2, 0.5, 0.2, 0.5, 0.2, 0.5])], everywhere()))
    # A frame exactly a second after another is not in its window, and one a hair less is.
    edge = np.array([0.0, 0.5, 0.999999999, 1.0, 1.5, 2.0])
    out.append(make_case("a-second-apart", edge, [np.array([0.2, 0.5, 0.2, 0.5, 0.2, 0.5])], everywhere()))

    # The area (FL-05): one block at 5 a second, 17 blocks inside one window, 16, 17 spread so that no window holds them,
    # 17 in the bottom right corner, and 16 at 5 a second with a 17th at 2 (the window counts its 17th block).
    t = steady(24, 3)
    still = np.full(len(t), 0.25)
    five = toggle(t, 5)
    sixteen = [r * COLS + c for r in range(3, 7) for c in range(4, 8)]
    for name, blocks in (
        ("area-one-block", [9 * COLS + 16]),
        ("area-17-in-a-window", sixteen + [3 * COLS + 8]),
        ("area-16-in-a-window", sixteen),
        ("area-17-spread", sixteen + [3 * COLS + 15]),
        ("area-17-in-the-corner", [r * COLS + c for r in range(14, 18) for c in range(28, 32)] + [17 * COLS + 21]),
    ):
        part = np.zeros(BLOCKS, dtype=int)
        part[blocks] = 1
        out.append(make_case(name, t, [still, five], part))
    part = np.zeros(BLOCKS, dtype=int)
    part[sixteen] = 1
    part[3 * COLS + 8] = 2
    out.append(make_case("area-16-and-a-17th-slower", t, [still, five, toggle(t, 2)], part))

    # The share rule is broken at a quarter of the blocks and not a block short of it.
    t = steady(24, 3)
    for name, blocks in (("a-quarter-of-the-blocks", BLOCKS // 4), ("a-block-short-of-a-quarter", BLOCKS // 4 - 1)):
        part = (np.arange(BLOCKS) < blocks).astype(int)
        out.append(make_case(name, t, [np.full(len(t), 0.25), toggle(t, 6)], part))

    # Every block its own random walk, at uneven times.
    t = np.maximum.accumulate(np.cumsum(rng.uniform(0.01, 0.09, 80)))
    walk = np.clip(0.5 + np.cumsum(rng.normal(0, 0.07, (BLOCKS, len(t))), axis=1), 0, 1)
    out.append(make_case("random-walk", t, walk, np.arange(BLOCKS)))

    # Two halves that swap in step: every block flashes and the mean of all blocks does not move.
    t = steady(24, 3)
    a = toggle(t, 6)
    out.append(make_case("swapped-halves", t, [a, 0.75 - a], (np.arange(BLOCKS) % COLS >= 16).astype(int)))

    # What the effects add. The input toggles, 3 times a second; the output is
    t = steady(24, 3)
    inp = toggle(t, 3)
    # (a) the same: nothing is added,
    out.append(make_case("added-none", t, [inp], everywhere(), [inp]))
    # (b) the opposite, swings at the same frames in the other direction: all added,
    out.append(make_case("added-opposite", t, [0.75 - inp], everywhere(), [inp]))
    # (c) the same a frame later: all added,
    late = np.concatenate([[inp[0]], inp[:-1]])
    out.append(make_case("added-a-frame-late", t, [late], everywhere(), [inp]))
    # (d) twice the rate and turned over: every other swing is at a frame where the input swings the same way, and
    # is not added,
    out.append(make_case("added-double-rate", t, [0.75 - toggle(t, 6)], everywhere(), [inp]))
    # (e) a flat output over a flashing input: none is added, and one block alone flashing over a flat input is.
    flat = np.full(len(t), 0.4)
    out.append(make_case("added-flat-over-flashing", t, [flat], everywhere(), [inp]))
    out.append(make_case("added-one-block", t, [flat, toggle(t, 6)], lone_block(), [flat, flat]))

    # A run at the second 1.0 on, to follow a run that was longer: for the counter that starts again.
    t = steady(24, 3) + 1.0
    out.append(make_case("flat-2-late", t, [toggle(t, 2)], everywhere()))
    return out


def lone_block():
    mapping = everywhere()
    mapping[3 * COLS + 5] = 1
    return mapping


def means():
    """Frames of 576 numbers and `luminance.mean(axis=(1, 2))` of them, for the page's own mean."""
    rng = np.random.default_rng(7)
    frames = np.concatenate([rng.random((30, ROWS, COLS)), np.full((10, ROWS, COLS), 0.8), np.full((10, ROWS, COLS), 0.1)])
    frames[40:] *= rng.choice([1.0, 0.7000000000000001, 0.3], size=(10, 1, 1))
    return {"frames": frames.reshape(len(frames), -1).tolist(), "means": frames.mean(axis=(1, 2)).tolist()}


def constants():
    return {
        "GRID": list(flash.GRID),
        "THRESHOLD": flash.THRESHOLD,
        "DARK": flash.DARK,
        "LIMIT": flash.LIMIT,
        "AREA": flash.AREA,
        "AREA_WINDOW": list(flash.AREA_WINDOW),
        "AREA_RANK": flash.AREA_RANK,
    }


def run(argv):
    """What the command prints, as text (the browser tests' one Python process calls it)."""
    return json.dumps({"cases": cases(), "means": means(), "constants": constants()}) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
