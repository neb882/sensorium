# WB-19: contrast, and magnification's widen, in the page

> **Status 2026-12-02:** written, not yet read. Asked for by the orchestrator on 2026-12-02 after FX-16 merged into
> main at 737dc45 (`docs/reports/FX-16.md`).

**Branch:** `wb-19-contrast-and-widen-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. No download.

## Decides

Whether the page draws FX-16's two additions as the Python does. Today the page marks `contrast` as an effect it does
not have, and `magnification`'s `widen` is a slider that does nothing.

## Files

May touch: a new `web/effects/contrast.js`, `web/effects/index.js`, `web/effects/magnification.js`; new test files and
helpers in `web/tests/` (a Python helper must have `run(argv)`); `web/tests/ui.test.mjs` (only the list of effects with
modules); `web/tests/magnification.test.mjs` (only to add `widen` cases); `web/README.md` (the effects table and the
section on magnification); `CLAUDE.md` (the tests' table only); `docs/reports/WB-19.md` and `docs/reports/WB-19/`.

May not touch: any other effect module, `web/lib/`, `web/app.js`, `web/effects.json`, anything under `sensorium/`,
`tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

The references are `sensorium/effects/contrast.py` (read `curve` and `apply` whole) and
`sensorium/effects/magnification.py` as FX-16 left it. Do what they do, number for number.

1. **Contrast.** A module `contrast` whose shader applies `curve` to each channel of the sRGB-encoded picture, as the
   Python's `apply` does on the frame it is handed (find out which numbers that is, as the other modules that work on
   encoded values do, and say so in a comment). `k = 2 ** amount - 1` is worked out in script. Each half on an
   argument held to 1, `v <= pivot` choosing the lower, as the Python does. At `amount` 0 the module returns the input
   untouched (the page's test of an effect that is off already passes it by: say whether it does, and if not, copy the
   input as the other modules do at their zero).
2. **Widen.** In `magnification`'s shader the read across is `cx + (x - cx) / (1 + zoom * widen)` and up and down is as
   before. At `widen` 1 the pixels must be the same bytes as the module's before this order.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, and the report lists each break and what caught it. The bound is WB-03's: at most 2 levels in any
channel of any pixel, under 0.5 on average, against `sensorium render`.

- **Contrast, same as the reference:** `chart`, `scene` and `web/photo.png` if it is on `lane-page` by then (else
  `docs/images/source.png`) through `tests/profiles/contrast.json` at 0.25, 0.5 and 1; and through profiles written at
  test time with `amount` -1, -0.5, 0.5 and 1 at `pivot` 0.2, 0.5 and 0.8. Each at `amount` other than 0 differs from
  the input by more than 2 levels somewhere.
- **The curve's own numbers:** the shader's text run on 4096 values from 0 to 1 (the way `web/tests/noise.test.mjs`
  runs shader text) gives the Python's `curve` within 1e-6 at the amounts and pivots above, and keeps 0, 1 and `pivot`
  within 1e-6.
- **Widen, same as the reference:** both test pictures through `tests/profiles/widen.json` at 0.25, 0.5 and 1, and
  `widen` 0.5, 1.5 and 2 at `zoom` 0.2 through profiles written at test time; each differs from the same at `widen` 1.
  At `widen` 1 the floats are those of the module before this order (keep its text at the commit this branch starts
  from in a test file with its sha256, as `web/tests/stepped-copies-before.mjs` does), bit for bit, on two shapes, each
  on a fresh graphics context since both use the same program key.
- **Shapes:** 53 by 41, 41 by 53, 1 by 9, 9 by 1 and 1 by 1, for both.
- **The list** of effects with modules gains `contrast`; a profile naming it can be chosen; **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-19/`, at most 150 KB each: `scene` through `contrast.json` at 1
  and through `widen.json` at 1, page beside Python, labelled. Say what each shows and not whether it is plausible.

Flashing: neither depends on time. Say so.

## Report

`docs/reports/WB-19.md`, on the order's branch, in the builder's fixed form with the full tables.
