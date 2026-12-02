# WB-14: stepped copies along rays, and up to eight, in the page

> **Status 2026-12-02:** written. `sn-reader` reads it before it is sent.

**Branch:** `wb-14-copies-rays-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page draws `stepped-copies` as the Python now does. FX-15 (`docs/reports/FX-15.md`) gave it a parameter
`rays` and let `copies` go up to 8. The page's module (WB-11) takes at most 6 copies and has no `rays`, so since
`web/effects.json` changed, a profile with 7 or 8 copies, or with `rays` above 0, draws differently in the page from
the Python, and nothing says so. The psilocybin profile is to use the rays (FX-15's order).

## Files

May touch: `web/effects/stepped-copies.js`; `web/tests/stepped-copies.test.mjs` and `web/tests/copiestools.mjs`, and
new test files and helpers in `web/tests/` (a Python helper must have `run(argv)`); `web/README.md` (the row and the
section on stepped copies only); `CLAUDE.md` (the tests' table row for stepped copies); `docs/reports/WB-14.md` and
`docs/reports/WB-14/`.

May not touch: any other effect module, `web/lib/` (the module keeps its own place weight and copy pass, as now),
`web/app.js`, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

The reference is `sensorium/effects/stepped_copies.py` as FX-15 left it: read `directions` and `apply` whole, and do
what they do, number for number.

1. **Up to eight copies.** The weights go to the shader as eight single numbers (`uW0` to `uW7`; `gpu.pass` sets no
   arrays), the loop runs to 8, and `copyCount` and `copyWeights` take 8 as the most. The count is still
   `floor(copies + 0.5)`.
2. **Rays.** With `rays` 0 the step is the angle's, the same at every pixel, as now: the pixels with `rays` 0 must be
   the same bytes as the module's before this order, for every other setting. With `rays` above 0 each pixel's step is
   `directions` of the Python: `a` the angle's (cos, sin), the same everywhere and worked out in script; `o` the unit
   vector from the frame's centre `((width - 1) / 2, (height - 1) / 2)` to the pixel, turned by the angle, and `a` at
   the centre itself (distance under 1e-9); `(1 - rays) * a + rays * o` made a unit vector, and `a` where it is
   shorter than 1e-9. Copy `k` reads the picture at the pixel less `k / n * reach * height` times that step, with the
   mirrored edge, as now.
3. **Documents:** `web/README.md`'s row and section for stepped copies say what `rays` does and that eight copies are
   the most.

## Measure

Milliseconds for one 1920 by 1080 frame at `reach` 0.1, `copies` 8, `rays` 1, `place` 0.5 (median of five after two
warm-ups, to the end of `readPixels`). Name the browser and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. The bound is WB-03's (2 levels, under 0.5 on
average).

- **Same as the reference:** `chart` and `scene` through profiles written at test time with `reach` 0.1 and: `copies`
  7, 7.5 (eight copies) and 8; `rays` 0.5 and 1, each with `angle` 0 and 45; `rays` 1 with `place` 1 and -1. Each at 1
  differs from the input by more than 2 levels, and each `rays` case differs from the same profile at `rays` 0.
- **Unchanged at rays 0:** for the existing tests' settings, the page's bytes at `rays` 0 equal the bytes the module
  gave before this order (keep the old module's text in the test as a reference, or render both in one page run).
- **The centre:** on 53 by 41 and 41 by 53 (odd: one pixel is the centre exactly) and 1 by 1, with `rays` 1 and 0.5,
  within the bound and no NaN. At `rays` 1 with `angle` 180 the direction at every pixel but the centre is the
  opposite of `o`, so `(1 - rays) * a + rays * o` is never short; say whether any setting the parameters allow makes it
  short away from the centre (`rays` 0.5 with `angle` 180 does, on the pixels straight left of the centre, where the turned ray points right and cancels the angle's step),
  and hold that case to the Python.
- **No console errors.**
- For the orchestrator's look, under `docs/reports/WB-14/`: the page's render of `scene` with `reach` 0.15, `copies` 8,
  `rays` 1 beside the Python's, labelled, and the same at `rays` 0.5. They show only the synthetic scene. Say what each
  shows and not whether it is plausible.

Flashing: nothing here depends on time. Say so.

## Report

`docs/reports/WB-14.md`, on the order's branch, in the builder's fixed form with the full tables.
