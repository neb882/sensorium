# FX-04: colour suppression

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-04.md`.

**Branch:** `fx-04-colour-suppression`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the ketamine profile can drain colour. The first reference video's ketamine state loses 13 percent of
its colourfulness on average and 44 percent in its greyest second, measured from the file
(`docs/REFERENCES.md`). The Effect Index's entry names antipsychotics as the usual cause, not dissociatives,
so in a ketamine profile this effect's source is the reference video.

## Files

May touch: a new `sensorium/effects/colour_suppression.py`, a new `tests/test_colour_suppression.py`, a new
`tests/profiles/suppression.json`, a new `tests/golden/suppression.json`, `docs/reports/FX-04.md` and
`docs/reports/FX-04/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `colour-suppression`, built to <https://effectindex.com/effects/colour-suppression>. Read the
entry. In this project's words: colours look darker, greyer and harder to tell apart, and at higher levels the
view can look black and white.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_enhancement.py` is the model: this effect is its
   opposite and can share its way of working (linear light, grey of the same luminance from
   `sensorium.colour.LUMINANCE`).
2. Parameters, both strength, both default 0:
   - `greyness`, 0 to 1: each colour moves this share of the way to the grey of its own luminance. At 1 the
     picture is black and white.
   - `darkening`, 0 to 0.8: the luminance of every pixel is multiplied by `1 - darkening`.
3. With both at 0 the frame comes back unchanged, as the input itself.
4. `flicker` stays False.
5. Add `tests/profiles/suppression.json`, class `test`, with `greyness` from 0 at intensity 0 to 1 at 1 and
   `darkening` from 0 at 0 to 0.3 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `greyness` 0.5.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_colour_suppression.py`, each checked by breaking the code it
  covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - With `darkening` 0, the luminance of every pixel is kept to within 1e-9 at `greyness` 0.3, 0.7 and 1, on
    the `chart` and the `scene`.
  - Each pixel's distance from its grey, in linear light, is the input's times `1 - greyness`, channel by
    channel, to within 1e-9.
  - At `greyness` 1 the three channels of every pixel are equal to within 1e-9.
  - Grey stays the same grey at any `greyness` with `darkening` 0.
  - With `greyness` 0, the luminance of every pixel is the input's times `1 - darkening`, to within 1e-9, and
    the ratio between a pixel's channels in linear light is unchanged.
  - More `greyness` never leaves a pixel further from its grey, and more `darkening` never leaves it brighter.
- `tests/golden/suppression.json`, written with `SENSORIUM_UPDATE_GOLDEN=suppression uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-04/`: `chart` and `scene` as input and at
  `greyness` 0.3, 0.6 and 1 with `darkening` 0, and at `greyness` 0.6 with `darkening` 0.3, each as its own
  PNG and as one side-by-side per picture.

## Report

`docs/reports/FX-04.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
