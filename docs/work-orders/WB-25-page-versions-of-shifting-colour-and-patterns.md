# WB-25: the page's versions of shifting colour and patterns on surfaces

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-25-page-shifting-and-patterns`, from `ccr-3336c323-o8d9o0`. **For:** builder. Files under `web/`,
`web/README.md`'s list of what the page draws, and the profile and hash files named below.

**Why.** The orchestrator built two effects in Python on 2026-12-02 for the psychedelic drafts:
`colour-shifting` and `environmental-patterning`. The page is where the owner and visitors see a draft, and it
cannot draw either yet, so the bolder LSD and psilocybin drafts cannot be offered there.

## Do

1. **`web/effects/colour-shifting.js`,** as `sensorium/effects/colour_shifting.py` computes it. Its surfaces come
   from the whole-number lattice (`sensorium/lattice.py`), which the page already has in shader text for
   `drifting`. The seed is the effect's own, taken as `drifting` and `nystagmus` take theirs: the Python's when it
   is given, the page's own default otherwise.
2. **`web/effects/environmental-patterning.js`,** as `sensorium/effects/environmental_patterning.py` computes it:
   the cube root of luminance, blurred twice (the kernel and repeated border of `blur_plane`, which are those of
   `visual-acuity-suppression`), the phase, the two cuts (dark parts and flat parts) and the tint. The second blur
   is broad (`radius` times about 3.9 of the fitted height at most 0.15 of it). If it cannot be drawn at full
   size in good time, say so in the report with the time measured, and do not swap in a cheaper blur without
   asking: the ridges' places depend on it.
3. **Profiles.** Copy `docs/drafts/lsd-5.json` to `web/profiles/lsd-draft.json` and `docs/drafts/psilocybin-5.json`
   to `web/profiles/psilocybin-draft.json` (keep the names `lsd-draft` and `psilocybin-draft`, with an `about` in
   the manner of the files they replace). Write their hashes again after looking at the frames
   (`SENSORIUM_UPDATE_GOLDEN`). Change the sentence in `CLAUDE.md` that names the drafts the page offers, and
   nothing else there.

## Checks (few)

- The ridges of `environmental-patterning` multiply small differences: a phase is `bands` times a blurred
  lightness, with `detail` adding three times more. If the page cannot be held within 2 levels of the Python
  there, hold it to the bound it can keep, give the measured worst case and the reason in the test and the
  report, and check instead that the ridges lie in the same places (the page's picture and the Python's agree to
  within 2 levels after both are blurred by 2 pixels, or a check of your own that a person would accept).
- `colour-shifting`: within 2 levels of the Python, and under 0.5 on average, through `tests/profiles/shifting.json`
  on both pictures at three intensities, with `tint` at 0 and at 0.6, and at 0 and 2 seconds of a clip.
- `environmental-patterning`: through `tests/profiles/patterning.json` on both pictures and `web/photo.png` at
  three intensities, and at 0 and 2 seconds of a clip.
- Both drafts can be chosen in the page and draw without a console error. The page's flash counter on the test
  video through each draft at intensity 1 stays under 3 a second.
- `uv run pytest` and `npm test` pass.

## Report

`docs/reports/WB-25.md`, short, with one screenshot of the page showing `lsd-draft` on the sample picture at
intensity 1, as a JPEG under 400,000 bytes.
