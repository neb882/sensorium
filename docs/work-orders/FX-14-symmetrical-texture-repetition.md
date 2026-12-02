# FX-14: symmetrical texture repetition

> **Status 2026-12-02:** written, not started.

**Branch:** `fx-14-symmetrical-texture-repetition`, from `main`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. No download.

## Decides

Whether the first effect of the geometry family can be built with plain image work. The Effect Index's
entry, <https://effectindex.com/effects/symmetrical-texture-repetition>, is of rough textures mirroring into
symmetrical patterns, mostly at the edge of vision. The references show it: rosettes and medallions made of
moss, cloth or gravel themselves, on textured things and absent from plain ones, 25 to 60 percent solid at
their second level, coming and going over seconds (`docs/REFERENCES.md`, "What video 7 shows, level by
level" and "What a second model saw in video 7": described, sizes by eye). The orchestrator tried the
arithmetic below on the project's photograph and on the synthetic scene on 2026-12-02: it draws rosettes
out of the moss, and with the texture gate it leaves the sky, the hills and the sun of the scene alone.
Nobody has rated it.

The coming and going needs no code: a profile's waves give it (`docs/PROFILES.md`). No profile under
`web/profiles/` changes here. Holding a rosette to a surface while the camera moves is not built here: the
cells sit still on the screen.

## Files

May touch: a new `sensorium/effects/symmetrical_texture_repetition.py`, a new
`tests/test_symmetrical_texture_repetition.py`, a new `tests/profiles/symmetry.json` with its
`tests/golden/symmetry.json`, `web/effects.json` (only by running the command that writes it),
`tools/readme_pictures.py` (one entry in `SETTINGS`) and the two pictures it writes again under
`docs/images/`, `README.md` (only the count of effects and the grid's caption, if they name a number),
`docs/EFFECTS.md` (the table of what is built and the effect's own section), `CLAUDE.md` (only the counts of
built effects, the list of effects the page lacks, and one row of the tests' table), `web/README.md` (only a
count or list of the effects the page lacks, if it has one), `docs/reports/FX-14.md` and
`docs/reports/FX-14/`.

May not touch: any other effect, `sensorium/warp.py`, `sensorium/lattice.py`, `sensorium/render.py`,
anything else under `web/`, any existing file in `tests/` (if an existing test fails because the page lacks
the new effect, stop and report: do not edit it), `tests/golden/` and `tests/profiles/` beyond the two new
files, `web/profiles/`, `docs/PROGRESS.json`. No existing hash may move.

## Do

The effect is named `symmetrical-texture-repetition`, `index_entry = True`, `flicker = False`. Its
`built_to` is the entry's address and `docs/REFERENCES.md`, videos 6 and 7. Its text says what is under
"Decides", with every constant below marked guessed.

| Parameter | Range | Default | Kind | What it does |
|---|---|---|---|---|
| `solidity` | 0 to 1 | 0 | strength | At the middle of a cell, the part of the picture that its mirrored self replaces. |
| `cell` | 0.04 to 0.6 | 0.15 | character | The distance between the centres of neighbouring cells, as a part of the height. |
| `folds` | 2 to 16 | 6 | character | How many times a cell repeats round its centre. Each repeat is a wedge and its mirror image. Read as the nearest whole number. |
| `share` | 0 to 1 | 0.5 | character | The part of the cells that mirror. The others leave the picture alone. |
| `scatter` | 0 to 0.4 | 0.4 | character | How far the centres are moved off a regular grid, in cell distances: each of a centre's two coordinates by up to half of this. |
| `spin` | 0 to 1 | 1 | character | How far each cell's mirror line is turned by chance. At 0 every cell's first mirror line points right. At 1 it may point anywhere. |
| `texture` | 0 to 1 | 1 | character | How far the effect keeps to the textured parts of the picture. At 0 it is everywhere. At 1 a plain part is left alone. |
| `outward` | 0 to 1 | 0 | character | How far the effect keeps away from the middle of the frame. At 0 it is everywhere. At 1 there is none at the centre and all of it at the edges. |

At `solidity` 0 the effect returns the picture it was given. Nothing depends on the time. The effect takes
one whole number from its stream when it is made, `seed`, as `drifting.py` does, and nothing else from it.

The arithmetic, in linear light, with `h` and `w` the frame's height and width in pixels, `x` and `y` a
pixel's column and row, `n` the whole number of folds and `S = sqrt(3) / 2`. Write each piece as a function
of the module by the name given, so that a test can call it.

1. **Cell coordinates.** `u = (x - (w - 1) / 2) / (cell * h)`, `v = (y - (h - 1) / 2) / (cell * h)`.
2. **Centres, `centres(u, v, seed, scatter)`.** The grid is triangular: the centre named `(i, j)`, whole
   numbers, lies at `(i + 0.5 * (j mod 2) + scatter * H(i, j, 1), j * S + scatter * H(i, j, 2))`, where
   `H(i, j, k)` is `sensorium.lattice.height(i & 0xFFFFFFFF, j & 0xFFFFFFFF, 0, seed, k)`, a number from
   -0.5 to 0.5. For each point the nearest centre is looked for among the nine with `j` in `round(v / S) - 1`
   to `+ 1` and, for each such `j`, `i` in `round(u - 0.5 * (j mod 2)) - 1` to `+ 1`. It returns the
   nearest centre's place `(cu, cv)`, its name `(i, j)`, the distance to it `d1` and the distance to the
   second nearest of the nine, `d2`.
3. **Which cells mirror, and their turn.** A cell is on when `H(i, j, 3) + 0.5 < share`. Its mirror line is
   turned by `turn = spin * (H(i, j, 4) + 0.5) * 2 * pi`.
4. **The fold, `fold(du, dv, turn, n)`.** With `du = u - cu`, `dv = v - cv`, `r = hypot(du, dv)`,
   `a = 2 * pi / n`, `m = (atan2(dv, du) - turn) mod a` and `t = min(m, a - m) + turn`, it returns
   `(r * cos(t), r * sin(t))`: the same distance from the centre, with the angle mirrored into the first
   half wedge.
5. **The mirrored picture.** Each pixel reads the picture, in linear light, at
   `x' = (cu + r * cos(t)) * cell * h + (w - 1) / 2` and `y'` likewise, with `sensorium.warp.sample` and
   `edge="mirror"`.
6. **The cell weight.** `smoothstep((d2 - d1) / 0.35)`, with `smoothstep(q) = q * q * (3 - 2 * q)` on `q`
   held to 0 to 1. It is 0 on the line between two cells, so no seam shows, and 0 everywhere in a cell that
   is off.
7. **The texture gate, `texture_gate(luminance, h)`.** With `L` the relative luminance in linear light,
   `g = log(L + 0.02)`, `box(a, k)` the mean over a square of `2 * k + 1` pixels a side with the edge
   repeated, `kf = max(1, round(0.004 * h))` and `kc = max(1, round(0.03 * h))`: the measure of texture is
   `T = box(abs(g - box(g, kf)), kc)`, and the gate is `smoothstep((T - 0.03) / 0.07)`. The weight from it
   is `1 - texture * (1 - gate)`.
8. **The outward weight.** With `m` as in `stepped_copies.py` (1 at the frame's centre, 0 on every edge) and
   `q = m * m * (3 - 2 * m)`, the weight is `1 - outward * q`.
9. **The mix.** `mix = solidity * cell weight * texture weight * outward weight`, and the result is
   `(1 - mix) * picture + mix * mirrored`, in linear light, then back to sRGB. Where `mix` is 0 the pixel is
   the input's own value, exactly: copy it, do not pass it through the conversion.

Add the test profile `tests/profiles/symmetry.json` (class `test`): this effect alone, `solidity` rising
from 0 to 0.9, everything else at its default, and write its hashes
(`SENSORIUM_UPDATE_GOLDEN=symmetry uv run pytest tests/test_golden.py`) after looking at the frames. Add the
effect to `SETTINGS` in `tools/readme_pictures.py` at `solidity` 0.9 and write the README's pictures again.

## Measure

- Seconds a frame at 640 by 360 and at 1920 by 1080, at the defaults with `solidity` 0.9.
- On the synthetic `scene` at 640 by 360, `solidity` 0.9: the part of the pixels of the sky (the rows above
  the hills) that change at `texture` 1 and at `texture` 0.

## Done when

Each with its command and last lines in the report, and each test checked by breaking the code it covers
(`PYTHONDONTWRITEBYTECODE=1`).

- `tests/test_symmetrical_texture_repetition.py` holds at least these:
  - `centres` against a search of all 49 centres with `i` and `j` within 3 of the point's own, for 10,000
    seeded points at `scatter` 0, 0.2 and 0.4: the same nearest centre and `d1` everywhere, and the same
    `d2` wherever `d2 - d1` is under 0.35;
  - `fold`: a point keeps its distance from the centre; a point already in the first half wedge is returned
    as it is; a point and its mirror image in the cell's mirror line give the same result; turning a point
    by one whole wedge gives the same result; for `n` of 2, 3, 6 and 16;
  - with `folds` 2, `spin` 0, `scatter` 0, `share` 1, `texture` 0, `outward` 0, `solidity` 1 and `cell`
    0.6 on a frame of 181 by 321 of seeded noise: wherever the cell weight is 1 inside the centre cell, the
    pixel at `(dy, dx)` from the frame's centre equals the input's pixel at `(abs(dy), abs(dx))` from it,
    within 1e-9 in linear light;
  - a cell that is off, and every pixel on a line between two cells (`d2 - d1` under 1e-6), keep the input
    exactly;
  - the part of the cells that are on, over 1,600 cells, is within 0.05 of `share` at 0.25, 0.5 and 0.75,
    none are on at 0 and all at 1;
  - the texture gate: on a frame whose left half is a smooth ramp and whose right half is seeded noise, at
    `texture` 1 the left half is the input exactly, further than `kf + kc` pixels from the line between the
    halves, and the right half changes; at `texture` 0 both change;
  - a flat frame stays flat within 1e-12 at every setting tried;
  - `outward` 1 keeps the centre pixel exactly and `outward` 0 does not (on noise, `texture` 0, `share` 1);
  - two sizes, 320 by 180 and 640 by 360, with one seed: a cell's centre is at the same part of the height
    in both, and the same cells are on;
  - the output does not depend on `FrameInfo`'s index or seconds;
  - another seed gives another picture, and the same seed the same;
  - a bright line along the frame's edge is mirrored and not smeared, as `tests/test_stepped_copies.py`
    tests it;
  - shapes of 1 by 1, 7 by 3, 5 by 200 and 333 by 17 come back with their shape and finite values.
- `uv run pytest` passes with nothing skipped, no existing hash moved, and `web/effects.json` is what the
  command prints. `tests/test_readme.py` passes with the new pictures.
- `npm test`: run it. The page does not draw this effect. If a page test fails for that reason, stop and
  report which.
- For the orchestrator's look, saved under `docs/reports/FX-14/`: the README photograph at 960 by 540
  through the effect at `solidity` 0.3, 0.6 and 0.9 at the defaults; at `cell` 0.3 with `folds` 8 and
  `outward` 1; at `folds` 2 with `spin` 0 and `cell` 0.45; and the synthetic `scene` at `texture` 1 and at
  `texture` 0. JPEG at quality 90, each under 1 MiB. Say what each shows. Do not say whether it resembles
  what a person sees.
- Flashing: nothing in the effect moves over time. Say so, and count one clip to show it:
  `tests/profiles/symmetry.json` at intensity 1 on a 4-second clip of the `scene` sliding sideways (as
  `tests/test_drifting.py` builds its pan, or `tools/make_test_clip.py`), with the count the tests use.

## Report

`docs/reports/FX-14.md`, on the order's branch, with the measurements, the pictures by path and what each
shows, and verified and not verified kept apart.
