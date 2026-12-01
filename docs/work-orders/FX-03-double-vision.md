# FX-03: double vision

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-03.md`. The order did not say which copy is
> the second: the builder made it the one toward the left or up, and the orchestrator accepted that.

**Branch:** `fx-03-double-vision`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the ketamine profile has its doubled picture. PsychonautWiki's page lists double vision for ketamine
and ties it to moderate to heavy doses (`docs/SUBSTANCES.md`). The first reference video shows it in its
ketamine, deliriant and alcohol states (`docs/REFERENCES.md`).

## Files

May touch: a new `sensorium/effects/double_vision.py`, a new `tests/test_double_vision.py`, a new
`tests/profiles/double.json`, a new `tests/golden/double.json`, `docs/reports/FX-03.md` and
`docs/reports/FX-03/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `double-vision`, built to <https://effectindex.com/effects/double-vision>. Read the entry and
its three levels. In this project's words: the view is seen twice over, as when the eyes are crossed. At the
first level it is subtle and can be ignored. At the second, fine detail such as text cannot be made out. At
the third, neither small nor large things can be made out.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_enhancement.py` is the model, and
   `sensorium/warp.py` has the read of a picture at shifted points.
2. Make two copies of the frame in linear light. Shift one by half the separation in one direction and the
   other by half the separation in the opposite direction, with `sensorium.warp.sample`, so that a shift of a
   part of a pixel works. Mix them and convert back.
3. Parameters:
   - `separation`, strength, 0 to 0.15, default 0: the distance between the two copies as a fraction of the
     frame's height.
   - `angle`, character, -90 to 90, default 0: the direction the copies part in, in degrees. 0 is sideways and
     90 is straight down.
   - `balance`, character, 0 to 0.5, default 0.5: the share of the light the second copy carries. At 0.5 the
     two are equal.
4. With `separation` at 0 the frame comes back unchanged, as the input itself.
5. `flicker` stays False.
6. The copies stand still in this order. Copies that sway or wander over time are not built yet: say so in the
   module's first lines.
7. Add `tests/profiles/double.json`, class `test`, with `separation` from 0 at intensity 0 to 0.06 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `separation` 0.03.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_double_vision.py`, each checked by breaking the code it
  covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - A flat grey frame comes back unchanged to within 1e-9 at any setting.
  - A single white pixel on black becomes two spots. The distance between their centres is `separation` times
    the height to within 0.05 of a pixel, along `angle`, for 0, 90 and 30 degrees, in a frame that is wider
    than it is tall.
  - The two spots carry `1 - balance` and `balance` of the light, to within 1e-9, for `balance` 0.5 and 0.3.
  - The midpoint between the two spots is the place of the original pixel, to within 0.05 of a pixel.
  - A `separation` worth half a pixel gives a spot spread over neighbouring pixels: the shift is not rounded
    to whole pixels.
  - The mean of each channel in linear light is kept to within 1e-6 on a frame whose border is one colour.
  - The same `separation` on the `scene` at 192 and at 384 pixels high (`synth.scene(512, 384)`) gives
    pictures that agree, after the larger is reduced by averaging 2 by 2 blocks, to a mean of under 2 levels.
- `tests/golden/double.json`, written with `SENSORIUM_UPDATE_GOLDEN=double uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-03/`: `chart` and `scene` as input and at
  `separation` 0.01, 0.03 and 0.06, and the `scene` at 0.03 with `angle` 45 and with `balance` 0.3, each as its
  own PNG and as one side-by-side per picture.

## Report

`docs/reports/FX-03.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
