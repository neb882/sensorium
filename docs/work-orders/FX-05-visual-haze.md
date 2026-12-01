# FX-05: visual haze

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-05.md`.

**Branch:** `fx-05-visual-haze`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the ketamine profile has its milky veil. The first reference video's ketamine state shows a haze over
the footage (`docs/REFERENCES.md`). The Effect Index's entry names psychedelics, deliriants and cannabinoids
as the usual cause, so in a ketamine profile this effect's source is the reference video.

## Files

May touch: a new `sensorium/effects/visual_haze.py`, a new `tests/test_visual_haze.py`, a new
`tests/profiles/haze.json`, a new `tests/golden/haze.json`, `docs/reports/FX-05.md` and
`docs/reports/FX-05/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `visual-haze`, built to <https://effectindex.com/effects/visual-haze>. Read the entry. In this
project's words: the air looks as if it were filled with smoke, fog or haze, from barely visible to so thick
that it is hard to see.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_enhancement.py` is the model.
2. Lay one even veil over the whole frame, in linear light: `output = frame * (1 - density) + veil * density`,
   where `veil` is a grey.
3. Parameters:
   - `density`, strength, 0 to 0.9, default 0: how much of each pixel is veil.
   - `lightness`, character, 0 to 1, default 0.7: the veil's grey as an sRGB-encoded value. A low value is
     dark smoke and a high one is bright fog.
4. With `density` at 0 the frame comes back unchanged, as the input itself.
5. `flicker` stays False.
6. Real fog is thicker over far things than near ones, and smoke moves. Neither is built: the veil is even and
   still. Say so in the module's first lines.
7. Add `tests/profiles/haze.json`, class `test`, with `density` from 0 at intensity 0 to 0.6 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `density` 0.4.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_visual_haze.py`, each checked by breaking the code it
  covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - Every pixel in linear light is `frame * (1 - density) + veil * density` to within 1e-9, on the `chart` and
    the `scene`, at `density` 0.15, 0.4 and 0.9 and `lightness` 0.2 and 0.7.
  - A flat frame of the veil's own grey comes back unchanged to within 1e-9 at any `density`.
  - The gap between the brightest and the darkest pixel, in linear light, is the input's times `1 - density`
    to within 1e-9.
  - More `density` never leaves a pixel further from the veil's grey.
  - The veil's grey is `lightness` taken as an sRGB-encoded value: at `density` 0.9 on a black frame, the
    output read back as sRGB is within 1e-9 of what that mix gives.
- `tests/golden/haze.json`, written with `SENSORIUM_UPDATE_GOLDEN=haze uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-05/`: `chart` and `scene` as input and at
  `density` 0.15, 0.4 and 0.8 with `lightness` 0.7, and at `density` 0.4 with `lightness` 0.2, each as its own
  PNG and as one side-by-side per picture.

## Report

`docs/reports/FX-05.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
