# WB-14: stepped copies along rays, and up to eight, in the page

> **Status 2026-12-02:** written, read by `sn-reader` and mended.

**Branch:** `wb-14-copies-rays-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page draws `stepped-copies` as the Python now does. FX-15 (`docs/reports/FX-15.md`) gave it a parameter
`rays` and let `copies` go up to 8. The page's module (WB-11) takes at most 6 copies and has no `rays`, so since
`web/effects.json` changed, a profile with 7 or 8 copies, or with `rays` above 0, draws differently in the page from
the Python, and nothing says so. The psilocybin profile is to use the rays (FX-15's order).

## Files

May touch: `web/effects/stepped-copies.js`; `web/tests/stepped-copies.test.mjs` (its assertions that pin
`copyWeights` at six numbers become eight), `web/tests/copiestools.mjs` and `web/tests/measure_copies.mjs`, and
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
   the centre itself (distance under 1e-9); `(1 - rays) * a + rays * o` made a unit vector, and `a` where it is shorter than 1e-9. Work `o` and the sum out as
   the Python does, step by step, with no `normalize()`, and keep the Python's two tests (the centre, the short sum):
   the short sum is met only where the cancellation is exact, which needs the same numbers for `a` inside `o` as for
   `a` itself. Copy `k` reads the picture at the pixel less `k / n * reach * height` times that step, with the
   mirrored edge, as now.
3. **Documents:** `web/README.md`'s row and section for stepped copies say what `rays` does and that eight copies are
   the most.

## Measure

Milliseconds for one 1920 by 1080 frame at `reach` 0.1, `copies` 8, `rays` 1, `place` 0.5 (median of five after two
warm-ups, to the end of `readPixels`), with `measure_copies.mjs` changed to these settings. Give the browser and the
renderer's own name (the software renderer's string) and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. The bound is WB-03's (2 levels, under 0.5 on
average).

- **Same as the reference:** `chart` and `scene` through profiles written at test time with `reach` 0.1 and: `copies`
  7, 7.5 (eight copies) and 8; `rays` 0.5 and 1, each with `angle` 0 and 45; `rays` 1 with `place` 1 and -1. Each at 1
  differs from the input by more than 2 levels, and each `rays` case differs from the same profile at `rays` 0.
- **Unchanged at rays 0:** keep the module as it was before this order, word for word, in a new file
  `web/tests/stepped-copies-before.mjs` (its `../lib/` imports resolve from there), with its sha256 pinned in the test
  (`86ce887354ad25c38ff03ac49b3a13be255be504a60f91fc3b8a5cb61fad3a37`, the text of `web/effects/stepped-copies.js` at
  6755e09). Run the old and the new through 32-bit float output (`runEffectOnFloats` or a helper like it), each on a
  fresh graphics context, since `gpu.program` caches a program by its key and both use `'stepped-copies'`; compare the
  floats bit for bit, for `copies` 1 to 6 and the existing tests' other settings at `rays` 0. A control: at `rays` 0.5
  the two differ. Check the test by changing the step at `rays` 0 by one unit in the last place, and by misnaming a
  uniform (`setUniform` passes an unknown name by in silence): both must fail it.
- **The centre:** on 53 by 41 and 41 by 53 (odd: one pixel is the centre exactly) and 1 by 1, with `rays` 1 and 0.5,
  within the bound, and in 32-bit float output every number finite (`Number.isFinite`), with `angle` 180 among them. - **The short sum:** at `rays` 0.5, at any angle, the pixels of the centre row left of the centre have `o` equal to
  `-a`, so the sum is 0 and the Python steps along `a` (the reader checked angles 0, 30, 45, 90, 137 and 180 on 41 by
  53: exactly the 26 centre-row pixels left of the centre). `chart` and `scene` are even and have no centre row, so on
  53 by 41 at `rays` 0.5 and `angle` 0, 45 and 180, compare those pixels to the Python's, by name, within the bound.
- **No console errors.**
- For the orchestrator's look, under `docs/reports/WB-14/`: the page's render of `scene` with `reach` 0.15, `copies` 8,
  `rays` 1 beside the Python's, labelled, and the same at `rays` 0.5. They show only the synthetic scene. Say what each
  shows and not whether it is plausible.

Flashing: nothing here depends on time. Say so.

## Report

`docs/reports/WB-14.md`, on the order's branch, in the builder's fixed form with the full tables.
