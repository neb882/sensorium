# FX-06: chromatic aberration

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-06.md`. The check of the `scene` at two
> sizes could not be met as written, because the scene made at two sizes differs from itself by more than 2
> levels. The builder compared what the effect changes instead, and the orchestrator accepted that.

**Branch:** `fx-06-chromatic-aberration`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the psychedelic profiles have their colour fringes. The first reference video shows them in its
lysergamide, psilocybin and mescaline states, growing toward the frame's corners, and the seventh shows them at
levels 2 and 3 (`docs/REFERENCES.md`). The Effect Index's entry names psychedelics as the usual cause.

## Files

May touch: a new `sensorium/effects/chromatic_aberration.py`, a new `tests/test_chromatic_aberration.py`, a new
`tests/profiles/fringes.json`, a new `tests/golden/fringes.json`, `docs/reports/FX-06.md` and
`docs/reports/FX-06/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `chromatic-aberration`, built to <https://effectindex.com/effects/chromatic-aberration>. Read the
entry. In this project's words: a coloured thing splits into offset, overlapping copies of itself, usually one
red, one green and one blue.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `double_vision.py` is the model: this effect moves
   channels where that one moves copies.
2. The green channel stays where it is and is returned as the input's own green. The red channel is the
   input's red read at a shifted place, and the blue channel is the input's blue read at a place shifted the
   opposite way, with `sensorium.warp.sample`, in linear light.
3. Parameters:
   - `spread`, strength, 0 to 0.05, default 0: how far the red and the blue copies each sit from the green
     one, as a fraction of the frame's height. Where `outward` is above 0, this is the distance at the frame's
     corners.
   - `outward`, character, 0 to 1, default 1: at 0 the shift is the same everywhere, along `angle`. At 1 it
     points away from the frame's centre and grows in proportion to the distance from the centre, from nothing
     at the centre to `spread` at the corners. Between the two, the shift is the mix of both.
   - `angle`, character, -90 to 90, default 0: the direction of the even part of the shift, in degrees. 0 is
     sideways.
4. With `spread` at 0 the frame comes back unchanged, as the input itself.
5. `flicker` stays False.
6. Fringes that follow the edges of things, and copies in colours other than red, green and blue, are not
   built: say so in the module's first lines.
7. Add `tests/profiles/fringes.json`, class `test`, with `spread` from 0 at intensity 0 to 0.02 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `spread` 0.01.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_chromatic_aberration.py`, each checked by breaking
  the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - The green channel of the output equals the input's exactly, at any setting.
  - A grey frame of one value comes back unchanged to within 1e-9 at any setting.
  - With `outward` 0: a single white pixel on black becomes a red, a green and a blue spot. The red and the
    blue spot each sit `spread` times the height from the green one, to within 0.05 of a pixel, on opposite
    sides along `angle`, for 0, 90 and 30 degrees, in a frame wider than it is tall.
  - With `outward` 1: a white pixel at the frame's centre stays white, and one near a corner splits by the
    share of `spread` that its distance from the centre is of the corner's, to within 0.1 of a pixel, with red
    and blue on a line through the centre.
  - The mean of the red and of the blue channel in linear light is kept to within 1e-6 on a frame whose
    border is one colour, with `outward` 0.
  - A `spread` worth half a pixel moves the red spot by half a pixel: the shift is not rounded.
  - The same `spread` on the `scene` at 192 and at 384 pixels high (`synth.scene(512, 384)`) gives pictures
    that agree, after the larger is reduced by averaging 2 by 2 blocks, to a mean of under 2 levels.
- `tests/golden/fringes.json`, written with `SENSORIUM_UPDATE_GOLDEN=fringes uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-06/`: `chart` and `scene` as input and at `spread` 0.005,
  0.01 and 0.02 with `outward` 1, and the `scene` at 0.01 with `outward` 0, each as its own PNG and as one
  side-by-side per picture.

## Report

`docs/reports/FX-06.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
