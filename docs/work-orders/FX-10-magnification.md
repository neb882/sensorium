# FX-10: magnification

> **Status 2026-12-01:** written, not started. It waits for a free builder.

**Branch:** `fx-10-magnification`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** a short sitting. No download.

## Decides

Whether the picture can be enlarged about its centre. The first reference video does this in two of its
states: steadily in the mescaline state, by 9 percent in 14 seconds, and as a slow swell of up to 3.5 percent
in the ketamine state (`docs/REFERENCES.md`, "How the footage is moved", measured). The Effect Index's entry
is [magnification](https://effectindex.com/effects/magnification): distant details look closer and enlarged.
The page's version is a later order.

## Files

May touch: a new `sensorium/effects/magnification.py`, a new `tests/test_magnification.py`, a new
`tests/profiles/magnification.json` with its `tests/golden/magnification.json`, `web/effects.json` (only by
running the command that writes it), `docs/EFFECTS.md` (the table of what is built and the effect's own
section), `CLAUDE.md` (only the count of effects, if it gives one), `docs/reports/FX-10.md` and
`docs/reports/FX-10/`.

May not touch: any other effect, `sensorium/warp.py`, `sensorium/render.py`, anything else under `web/`, any
existing file in `tests/golden/` or `tests/profiles/`, `docs/PROGRESS.json`.

## Do

1. The effect is named `magnification`. It has one parameter, a strength parameter: `zoom`, from 0 to 0.5,
   default 0. With `zoom` 0.1 everything is 10 percent larger and the outer part of the picture is lost past
   the frame's edges.
2. The pixel at `(x, y)` of the output reads the input at `c + ((x, y) - c) / (1 + zoom)`, where `c` is the
   frame's centre, `((width - 1) / 2, (height - 1) / 2)`. Read with `sensorium.warp.sample` in linear light,
   as `double_vision.py` does. An enlargement never reads outside the frame.
3. With `zoom` 0 the frame is returned unchanged, the same object, as every effect does at its defaults.
4. Say in the effect's own text what it is built to and what it leaves out: the entry also speaks of detail
   that is made up as the view closes in, and this effect makes up nothing, so an enlarged picture is softer.
   The centre of the enlargement cannot be moved yet.
5. `tests/profiles/magnification.json`, class `test`: `zoom` on a curve from 0 at intensity 0 to 0.3 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `zoom` 0.1.
- The sharpness of the `scene` at `zoom` 0, 0.03, 0.1 and 0.3, as `tools/frame_stats.py` measures it, as a
  part of the unchanged picture's.

## Done when

`uv run pytest` passes, with these new tests, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set:

- **A point moves out from the centre in proportion.** On a black frame 201 by 101 with one white pixel 20
  to the right of the centre and 10 below it, `zoom` 0.5 puts the brightest pixel 30 to the right and 15
  below. A white pixel at the centre stays the brightest pixel at the centre.
- **A flat frame stays flat,** to the last bit, at any `zoom`.
- **Enlarging by a whole number is exact.** At `zoom` 0.5 on a frame whose size makes the centre a whole
  pixel, the output pixel 3 to the right of the centre has the input's value 2 to the right, in linear light.
- **Two sizes agree.** The effect on a flat-coloured disc drawn at 320 by 180 and at 640 by 360 gives discs
  whose edges are at the same place as a part of the height, to within one pixel of the smaller frame.
- **Odd shapes:** 53 by 41 and 41 by 53 render, and the centre pixel keeps its value.
- The tests in `tests/test_effects.py` find the effect by themselves and pass.
- `tests/test_web_manifest.py` passes with `web/effects.json` written again, and `npm test` still passes. If
  a page test fails because the page now lists an effect it has no module for, stop and report it.

For the orchestrator's look, save under `docs/reports/FX-10/` the `scene` and the `chart` at `zoom` 0, 0.03,
0.1 and 0.3, side by side and labelled.

## Report

`docs/reports/FX-10.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the CI run's result and head commit for both
jobs, and the pictures by path with what each shows. Verified and not verified are kept apart.
