# WB-19: contrast, and magnification's widen, in the page

> **Status 2026-12-02:** written, read by `sn-reader` (who built both modules in a scratch copy and held them to the
> Python) and mended. Asked for by the orchestrator on 2026-12-02 after FX-16 merged into
> main at 737dc45 (`docs/reports/FX-16.md`).

**Branch:** `wb-19-contrast-and-widen-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. No download.

## Decides

Whether the page draws FX-16's two additions as the Python does. Today the page marks `contrast` as an effect it does
not have, and `magnification`'s `widen` is a slider that does nothing.

## Files

May touch: a new `web/effects/contrast.js`, `web/effects/index.js`, `web/effects/magnification.js`; new test files and
helpers in `web/tests/` (a Python helper must have `run(argv)`); `web/tests/ui.test.mjs` (only the list of effects with
modules); `web/tests/magnification.test.mjs` (to add `widen` cases, and to give its three existing float tests that
call `runEffectOnFloats(..., { zoom })` the value `widen: 1`, since the page always hands every parameter and without
it the divisor is NaN); a new `web/tests/magnification-before.mjs`; `web/README.md` (the effects table and the
section on magnification); `CLAUDE.md` (the tests' table only); `docs/reports/WB-19.md` and `docs/reports/WB-19/`.

May not touch: any other effect module, `web/lib/`, `web/app.js`, `web/effects.json`, anything under `sensorium/`,
`tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

The references are `sensorium/effects/contrast.py` (read `curve` and `apply` whole) and
`sensorium/effects/magnification.py` as FX-16 left it. Do what they do, number for number.

1. **Contrast.** A module `contrast` whose shader applies `curve` to each channel of the picture it is handed. The
   Python's `apply` acts on `frame / 255`, the sRGB-encoded values with no conversion to linear light; the page hands
   a shader the same kind of numbers (the 8-bit upload, then `rgba16f` of encoded values between effects). So this
   shader, unlike every other module, has no `srgbToLinear`: say so in a comment. `k = 2 ** amount - 1` is worked out
   in script and handed as a uniform. Keep each half on an argument held to 1, and `v <= pivot` choosing the lower, as
   the Python does, for fidelity; no test can see either (GLSL selects the other half away exactly and the halves meet
   at `pivot`), so they are exempt from the break check, and the report says so. At `amount` 0 the page already skips
   the effect (`isOff` in `web/lib/profile.js`: `amount` is its only strength parameter), so the module needs no copy
   of its own.
2. **Widen.** In `magnification`'s shader the read across is `cx + (x - cx) / (1 + zoom * widen)` and up and down is as
   before. Work both divisors out in script, in 64-bit, and hand them as one `vec2` uniform
   (`[1 + zoom * widen, 1 + zoom]`), as the module hands its divisor today: worked out in the shader in 32-bit floats,
   `1.0 + zoom * widen` differs in its last bit from the old `1 + zoom` for about 8 percent of zooms (the reader
   measured it at 0.18, 0.251, 0.111 and 0.236), and the pixels at `widen` 1 would not be the old module's.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. The bound is WB-03's: at most 2 levels in any
channel of any pixel, under 0.5 on average, against `sensorium render`.

- **Contrast, same as the reference:** `chart`, `scene` and `docs/images/source.png` (640 by 360; not `web/photo.png`)
  through `tests/profiles/contrast.json` at 0.25, 0.5 and 1; and through profiles written at test time with `amount`
  `[[0, 0], [1, a]]` (a strength parameter must start at its default, or the loader refuses the profile) for `a` -1,
  -0.5, 0.5 and 1, `pivot` `[[0, p], [1, p]]` for `p` 0.2, 0.5 and 0.8, rendered at intensity 1. Each differs from the
  input by more than 2 levels somewhere. A profile at `amount` 0 through the page gives the input's bytes (this holds
  the page's skip, not the module).
- **The curve's own numbers:** the module run through `runEffectOnFloats` (`web/tests/modulefloats.mjs`) on a 4096 by
  1 `rgba32f` picture of `i / 4095`, with the three pivots added as values of their own, gives the Python's `curve`
  (worked out at the same 32-bit inputs) within 1e-6 at the amounts and pivots above, and keeps 0, 1 and `pivot` within
  1e-6. The reader's prototype was within 1.8e-7.
- **Widen, same as the reference:** both test pictures through `tests/profiles/widen.json` at 0.25, 0.5 and 1, and
  `widen` 0.5, 1.5 and 2 with `zoom` `[[0, 0], [1, 0.2]]` at intensity 1 through profiles written at test time; each
  differs from the same at `widen` 1.
- **Widen 1 is the old module:** `web/tests/magnification-before.mjs` is `web/effects/magnification.js` exactly as it
  is at the commit this branch starts from (its `../lib/` imports resolve from `web/tests/` too), with its sha256 pinned
  in the test, as `web/tests/stepped-copies-before.mjs` is. Through `runModuleOnFloats` (each call on a fresh context,
  since both use the same program key), the new module at `widen` 1 gives the old one's floats bit for bit at `zoom`
  0.18, 0.251, 0.2 and 0.5 on 23 by 17 and 53 by 41. Check the test by working the divisor out in the shader: 0.18 and
  0.251 must fail it.
- **Shapes:** 53 by 41, 41 by 53, 1 by 9, 9 by 1 and 1 by 1, for both, held to the reference only: on a frame one
  pixel wide `widen` changes nothing, and contrast on 1 by 1 or 9 by 1 can leave the input as it was.
- **The list** of effects with modules gains `contrast`; a profile naming it can be chosen; **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-19/`, at most 150 KB each: `scene` through `contrast.json` at 1
  and through `widen.json` at 1, page beside Python, labelled. Say what each shows and not whether it is plausible.

Flashing: neither has a time of its own; a profile's waves on `amount`, `zoom` or `widen` are counted by the page as
for every effect. Say so.

## Report

`docs/reports/WB-19.md`, on the order's branch, in the builder's fixed form with the full tables. List for the
orchestrator the lines outside this order's files that it leaves out of date (the reader found `docs/EFFECTS.md` about
line 50, "the page does not draw it yet", and the counts of effects in `README.md` and `CLAUDE.md`).
