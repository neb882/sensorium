# FX-07: a dark edge round the frame

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-07.md`.

**Branch:** `fx-07-dark-edge`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the deliriant profile has the first piece of its base. The reference videos darken the frame toward
its edges: the first one's deliriant state from 03:12, and videos 2, 4 and 5 throughout
(`docs/REFERENCES.md`). The Effect Index has no entry for this, so the effect takes a plain name (`CLAUDE.md`,
"Effect names follow the Effect Index").

## Files

May touch: a new `sensorium/effects/dark_edge.py`, a new `tests/test_dark_edge.py`, a new
`tests/profiles/edge.json`, a new `tests/golden/edge.json`, `docs/reports/FX-07.md` and `docs/reports/FX-07/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `dark-edge`. It has no Effect Index entry: set `index_entry = False` and
`built_to = "docs/REFERENCES.md: the dark edge round the frame in reference videos 1, 2, 4 and 5"`. In this
project's words: the picture darkens toward its edges and corners, and the middle stays as it was.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_suppression.py` is the model for working in
   linear light, and `tests/test_effects.py` shows what `index_entry = False` asks for.
2. For each pixel, take its distance from the frame's centre as a share of the centre's distance to a corner:
   0 at the centre, 1 at the corner. Call it `rho`. Measure from the centre of the frame, `((width - 1) / 2,
   (height - 1) / 2)` in pixel coordinates, to the pixel's own coordinates.
3. The weight of the darkening is 0 where `rho` is at most `1 - reach`, and rises smoothly to 1 at `rho` 1:
   with `s = (rho - (1 - reach)) / reach` held to 0 to 1, the weight is `s * s * (3 - 2 * s)`.
4. In linear light, each pixel is multiplied by `1 - darkness * weight`.
5. Parameters:
   - `darkness`, strength, 0 to 1, default 0: the share of the light taken away at the corners.
   - `reach`, character, 0.1 to 1, default 0.5: how far the darkening reaches in from the corners, as a share
     of the way to the centre.
6. With `darkness` at 0 the frame comes back unchanged, as the input itself.
7. `flicker` stays False.
8. A tinted edge (the references' is often red-brown), an edge that closes from top and bottom like eyelids,
   and smoke that rolls in from the borders are not built: say so in the module's first lines.
9. Add `tests/profiles/edge.json`, class `test`, with `darkness` from 0 at intensity 0 to 0.9 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `darkness` 0.5.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_dark_edge.py`, each checked by breaking the code it
  covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - Every pixel whose `rho` is at most `1 - reach` equals the input exactly, for `reach` 0.3, 0.5 and 0.9.
  - On a flat white frame, every pixel in linear light equals `1 - darkness * weight` to within 1e-9, with
    the weight worked out in the test from the pixel's own place, for a frame wider than it is tall and for
    one taller than it is wide.
  - The four corner pixels of a flat frame come out equal to each other, and the picture is the same when
    flipped left to right and top to bottom.
  - Along the line from the centre to a corner of a flat frame, the output never rises.
  - The ratio between a pixel's channels in linear light is unchanged, on the `chart`.
  - More `darkness` never leaves a pixel brighter, and more `reach` never leaves a pixel brighter.
  - The same settings on a flat grey frame 256 by 192 and on one 512 by 384 give pictures that agree, after
    the larger is reduced by averaging 2 by 2 blocks, to within 1 level in every pixel. (The `scene` is not
    used for this: made at two sizes it already differs from itself by more than 2 levels, as FX-06 found.)
- `tests/golden/edge.json`, written with `SENSORIUM_UPDATE_GOLDEN=edge uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-07/`: `chart` and `scene` as input and at `darkness` 0.3,
  0.6 and 0.9 with `reach` 0.5, and the `scene` at `darkness` 0.6 with `reach` 0.9 and with `reach` 0.2, each
  as its own PNG and as one side-by-side per picture.

## Report

`docs/reports/FX-07.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
