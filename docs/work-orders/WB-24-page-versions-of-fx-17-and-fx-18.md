# WB-24: the page's versions of FX-17 and FX-18

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`. Taken off
> the page lane's queue so that it is not waited for.

**Branch:** `wb-24-page-fx17-fx18`, from `ccr-3336c323-o8d9o0`. **For:** builder. Files under `web/` only, and
`web/README.md`'s list of what the page draws.

## Do

1. **FX-18.** A new `web/effects/visual-acuity-enhancement.js`, as `sensorium/effects/visual_acuity_enhancement.py`
   computes it: a separable Gaussian blur in linear light (`sigma` is `radius` times the height, the kernel and
   the repeated border as in `visual-acuity-suppression`), `sharp = clamp(linear + amount * (linear - soft))`,
   mixed by the place weight in linear light, and the input's own bytes where the weight is 0.
2. **FX-17.** `web/effects/visual-acuity-suppression.js` gets `across`, `angle` and `place`, as
   `sensorium/effects/visual_acuity_suppression.py` computes them (`docs/reports/FX-17.md`). With `across` 1 and
   `place` 0 the page's pixels stay what they are today.
3. The page then draws every effect of `docs/drafts/dph-datura-2.json`. Add
   `web/profiles/dph-datura-draft.json` as a copy of it (name `dph-datura-draft`, an `about` in the manner of
   `web/profiles/lsd-draft.json`), list it in `web/profiles/index.json` after `lsd-draft`, and write its hashes
   (`tests/golden/dph-datura-draft.json`) after looking at the frames. Change the sentence in `CLAUDE.md` that
   names the drafts the page offers, and nothing else there.

## Checks (few)

- The page is within 2 levels of the Python, and under 0.5 on average, through `tests/profiles/sharpen.json` and
  the FX-17 test profile (find it in `tests/profiles/`) on both pictures at three intensities.
- For FX-17: one frame each at `angle` 0, 45 and 90 with `across` 0.1, and `place` -1 and 1.
- `dph-datura-draft` can be chosen in the page and draws without a console error.
- `uv run pytest` and `npm test` pass.

## Report

`docs/reports/WB-24.md`, short, with one screenshot of the page showing `dph-datura-draft` on the sample
picture at intensity 1, as a JPEG under 400,000 bytes.
