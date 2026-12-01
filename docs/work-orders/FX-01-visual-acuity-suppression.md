# FX-01: visual acuity suppression

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-01.md`.

**Branch:** `fx-01-visual-acuity-suppression`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether a dissociative profile has its first effect. The entry names this effect, with double vision, as most
commonly brought on by depressants and dissociatives (`docs/EFFECTS.md`).

## Files

May touch: a new `sensorium/effects/visual_acuity_suppression.py`, a new
`tests/test_visual_acuity_suppression.py`, a new `tests/profiles/acuity.json`, a new
`tests/golden/acuity.json`, `docs/reports/FX-01.md` and `docs/reports/FX-01/`.

The orchestrator adds the effect to `docs/EFFECTS.md` at the merge.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py` or
`sensorium/render.py`, stop and report.

## Do

The effect is `visual-acuity-suppression`, built to
<https://effectindex.com/effects/visual-acuity-suppression>. Read the entry. In this project's words: vision
loses sharpness and clarity and becomes partly to wholly blurred, like looking through an out-of-focus lens.
The entry says it may cover the whole view or parts of it.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_enhancement.py` is the model.
2. Blur the whole frame with a Gaussian. Do the blur in linear light (`sensorium/colour.py`), as a lens does,
   and convert back. Write it with NumPy alone, as two one-dimensional passes. Repeat the edge pixels at the
   border so that the frame's edges do not darken.
3. One strength parameter, `blur`: the Gaussian's standard deviation as a fraction of the frame's height,
   from 0 to 0.05, default 0. A fraction of the height keeps the look the same at any resolution.
4. Blurring only parts of the view is not in this order. Say "not built yet" in the module's first lines.
5. `flicker` stays False.
6. Add `tests/profiles/acuity.json`, class `test`, with `blur` running from 0 at intensity 0 to 0.03 at 1.

## Measure

- Seconds to blur one 1920 by 1080 frame at `blur` 0.01 and at 0.05.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_visual_acuity_suppression.py`, each checked by
  breaking the code it covers:
  - A flat grey frame comes back unchanged to within 1e-9, at any `blur`.
  - The mean of each channel in linear light is kept to within 1e-6 on a frame whose border is one colour.
  - On the `scene` picture, the mean absolute difference between neighbouring pixels falls as `blur` rises
    through 0.005, 0.01, 0.02, 0.04, and at 0.04 is under a quarter of the input's.
  - A single white pixel on black spreads into a spot whose measured standard deviation is within 5 percent of
    `blur` times the height, in both directions.
  - The same `blur` on the `scene` at 192 and at 384 pixels high (the second made by `synth.scene(512, 384)`)
    gives pictures that agree, after the larger is reduced by averaging 2 by 2 blocks, to a mean of under 2
    levels.
- `tests/golden/acuity.json`, written with `SENSORIUM_UPDATE_GOLDEN=acuity uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-01/`: `chart` and `scene` as input and at `blur` 0.005, 0.015
  and 0.03, each as its own PNG and as one side-by-side per picture.

## Report

`docs/reports/FX-01.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
