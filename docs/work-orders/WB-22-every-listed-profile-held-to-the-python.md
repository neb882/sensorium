# WB-22: every profile the page offers is held to the Python, and the page keeps 32-bit floats between effects

> **Status 2026-12-02:** written, read by `sn-reader` and rewritten. The reader measured every listed profile and found
> two outside the bound on the test video, and their cause: the page keeps 16-bit floats between effects, and
> `colour-enhancement` magnifies that rounding at saturated pixels. Asked for by the orchestrator on 2026-12-02, when it
> copied `docs/drafts/ketamine-6.json` and `docs/drafts/lsd-1.json` into `web/profiles/`.

**Branch:** `wb-22-listed-profiles`, from `lane-page` once main holds the new drafts (the orchestrator's 458525c) and
lane-page has merged it. **Worktree:** given in the brief. **For:** builder. **Budget:** one long sitting. No download.

## Decides

Whether every profile in `web/profiles/index.json` draws in the page what `sensorium render` draws, frame for frame,
within the bound; and the mend for the two that do not today.

## What the reader measured (lane-page's code at 359b142, the drafts of 458525c)

All 48 stills are within 1 level. On the test video's frames 0 to 48 at 24 a second:

| Profile | 0.5 | 1 |
|---|---|---|
| psilocybin-draft | **3** (frames 40, 41, blue channel) | 1 |
| lsd-draft | 2 (frame 7) | **6** (frames 7 to 18, blue, the yellow disc's edge) |
| ketamine-draft | 1 | 1 |
| ketamine | 4 at two near ties of tracers (WB-15's allowance covers them) | 1 |

**The cause.** The page keeps RGBA16F between effects (`web/lib/render.js` about line 110; `web/lib/gpu.js` line 10);
the Python keeps 64-bit floats. `colour-enhancement` is steep at saturated pixels, and the disc's colour (255, 217, 76)
is one. On lsd-draft's frame 7 at 1 the first five effects agree within 1 level and adding `colour-enhancement` gives 6:
the page draws (255, 225, 14), the Python (255, 225, 20). The Python's own effects with their values rounded to 16-bit
floats between effects give (255, 225, 14), the page's value exactly; on psilocybin-draft's frame 40 at 0.5 they give the
page's 3 too. So it is half-float rounding amplified, not a wrong module.

**The mend.** The page already requires drawing into float textures (`EXT_color_buffer_float`, `web/lib/gpu.js` line 32,
which covers RGBA32F), and every texture is read with `texelFetch` and `NEAREST` (no linear filtering of 32-bit floats is
needed). So the textures between effects become RGBA32F.

## Files

May touch: `web/lib/render.js` (the format of the textures between effects, and its comment); `web/lib/gpu.js` (only its
comment on the formats); a module's comment that names RGBA16F (`web/effects/contrast.js`); new test files and helpers in
`web/tests/` (a Python helper has `run(argv)` and is not named `test_*.py`); existing tests in `web/tests/` only where a
figure they print or hold moves with the mend (say which and why); `web/README.md` (where it names the format between
effects, and the tracers limit after a 16-bit input if it changes); `CLAUDE.md` (the tests' table only);
`docs/reports/WB-22.md` and `docs/reports/WB-22/`.

May not touch: any module's arithmetic, `web/lib/guard.js`, `web/lib/flash.js`, `web/profiles/`, `web/effects.json`,
anything under `sensorium/`, `tests/`, `tools/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **The test first.** Two files, `web/tests/listed-profiles-a.test.mjs` and `listed-profiles-b.test.mjs` (the
   profiles at even and odd places in `index.json`, so that `node --test` runs them side by side, each with its own Python
   helper: the reader measured about 5 minutes for all of it in one file, almost all of it the Python's renders), sharing
   a helper module. Each reads `web/profiles/index.json` when it runs, so a draft added later is held with no change. For
   each listed profile:
   - The test fetches `profiles/<name>.json` inside the page and renders that object (so that it is the profile the page
     offers); the Python reads the file on disk. Check that each name in `index.json` has its file and that the file's
     `name` is its stem.
   - **Stills:** `chart`, `scene` and `web/photo.png` at intensity 0.5 and 1 through `window.sensorium.render` with the
     Python's seeds (`web/tests/noise_seed.py`), against `sensorium render` of the same picture. A profile with waves (any
     parameter with a `waves` key) also at 1.5 seconds (`web/tests/render_at.py`). (A profile with waves and tracers would
     get no trail from `render_at.py`'s two equal frames; its waves are then held by the clip case only. None is listed
     today.)
   - **A clip:** frames 0 to 48 of WB-15's test video (`window.sensorium.testFrame(i)`, and the Python's frames from
     `web/tests/testclip.py`) through `clip(...)` at `i / 24` seconds, against `sensorium render FOLDER --fps 24
     --allow-flicker` of the helper's frames (only compared, never shown), at 0.5 and 1, in order.
   - **The bound** is WB-03's: at most 2 levels in any channel of any pixel, and a mean under 0.5 per frame. For a profile
     that names `tracers`, and only then, WB-15's allowance for its near ties: copy `holdsClipWithTies` and its constants
     (`TIE_MARGIN` 1e-5, `TIE_FRAMES` 33, `TIE_LEVELS` 8, `TIE_PER_FRAME` 2, `TIE_FRAMES_IN_CLIP` 4) from
     `web/tests/test-clip.test.mjs` into the shared helper (importing that file would run its tests), with a comment that
     they are WB-15's and must stay equal, and run `web/tests/tracer_ties.py` only for such profiles.
   - Each case prints its largest difference over frames and its largest per-frame mean, and differs from its input by
     more than 2 levels somewhere at intensity 1.
2. **Confirm the cause.** Run the test on the code as it is: psilocybin-draft at 0.5 and lsd-draft at 1 fail (give the
   figures). A Python helper (in `web/tests/`, for the report, not run by `npm test`) renders a failing frame with the
   Python's effects and its values rounded to 16-bit floats between effects, and gives the page's pixel.
3. **The mend.** The textures between effects in `web/lib/render.js` become `'rgba32f'`. Comments that name RGBA16F
   between effects say RGBA32F. Run every test: every pixel test must still pass. Measure again the tracers limit
   `web/README.md` gives after a 16-bit input (up to 29 levels, WB-04), and say whether it changed.
4. **Measure** milliseconds for one 1920 by 1080 frame through `psilocybin-draft` and `lsd-draft` at 1, before and after
   the mend (median of five after two warm-ups, to the end of `readPixels`), and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes.
- Before the mend the new test fails on psilocybin-draft at 0.5 and lsd-draft at 1 and passes on the rest; after it,
  every case passes. Both runs are in the report with a table of every profile, picture or clip, intensity, largest
  difference and largest per-frame mean.
- Breaks, each in a copy of `web/` served with `serve(directory)` (never edited in the tree): a profile in the page's copy
  changed by one parameter (through `page.route` on `profiles/<name>.json`) fails it; `contrast`'s `k` multiplied by 1.3
  fails it for `lsd-draft` and `ketamine-draft` (the profiles that use contrast; 1.01 is under a level and is not caught,
  the reader measured); and the textures between effects back at RGBA16F fail it on the two cases above.
- The time of the two files on the shared machine is in the report.

If, after the mend, a profile is still outside the bound, stop on that profile: report it in full (the first frame and
pixel outside, the effects at those values, whether it is a near tie of some effect's test), leave its case failing, and
say the branch is not ready to merge.

Flashing: nothing here is shown to a person. The clips are only compared.

## Report

`docs/reports/WB-22.md`, on the order's branch, in the builder's fixed form with the full tables.
