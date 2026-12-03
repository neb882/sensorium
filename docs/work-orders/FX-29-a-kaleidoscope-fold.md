# FX-29: a kaleidoscope fold (`scene-mirroring`, in many segments)

> **Status 2026-12-03:** written by the lane `lane-sound-dmt` under `docs/PIPELINE.md`, "Working fast". Not read by
> `sn-reader`: it touches no flash count, guard, render loop or profile format.

**Branch:** `fx-29-kaleidoscope`, from `lane-sound-dmt`. **For:** builder (Opus 5.5 at high effort: pixel maths).
Python and the page together, as FX-28 did.

**Why the kaleidoscope, and not `visual-twisting`.** The lane's choice, by what a person would see first in a DMT
render. dmt-6 at intensity 1 already shows a two-way and a four-way fold and the spiral of `recursion`, which curls the
scene about a centre much as twisting would. What no draft can show is the many-way fold that videos 10 and 11 reach at
their peak: video 10's chamber goes from left-right to four-way symmetry, and video 11 folds its canyon into a bright
octagonal opening framed by mirrored rock (reply 032, Part B, effects 10.3 and 11.3, and the summary table row for video
11: "4-way / octagonal fold centered on canyon opening", cross-faded in over 2 to 3 seconds; measured symmetries in the
text). `docs/EFFECTS.md` lists "more than two folds (a kaleidoscope)" as not built under `scene-mirroring`.

## Do

1. **In `sensorium/effects/scene_mirroring.py`,** a second mode beside the upright fold, with its own strength, so that
   the existing parameters, their defaults and every existing hash do not move.
   - `kaleido`, 0 to 1, default 0, a strength: the share of the kaleidoscope in the output, mixed in linear light.
   - `segments`, 4 to 16, default 8: how many equal wedges about the centre point. Read as the nearest even whole
     number. One wedge (the one the `angle` points into) is kept; every other wedge shows it again, mirrored on each
     wedge line, so the picture has that many mirror lines (8 is the octagon).
   - `angle`, -180 to 180 degrees, default -90: the middle of the kept wedge (-90 is straight up, the sky).
   - `spin`, -30 to 30 degrees a second, default 0, steady: the wedges turn about the centre at this rate, a function
     of the frame's seconds (0 for a still picture).
   - `kx`, `ky`, 0 to 1, default 0.5: the centre point, as parts of the width and height. (If the file already uses
     names that clash, choose others and say so.)
   - `core`, 0 to 1, default 0, as a part of the fitted height: within this distance of the centre the kaleidoscope
     fades out smoothly to the scene (0: whole everywhere). Optional; build it only if it costs little.
   - The fold reads the kept wedge with `sensorium/warp.py`, mirrored at the frame's edges. It runs after the upright
     fold when both are on.
2. **The page's version,** in the existing `scene-mirroring` shader, held to the Python within 2 levels through a test
   profile on both pictures at three intensities, and on the disc clip if `spin` is used.
3. **A test profile** `tests/profiles/kaleidoscope.json` and its hashes, after looking at the frames. No existing hash
   moves; if one does, stop and say why.
4. **A draft:** the newest DMT draft at the time you branch (today `dmt-6.json`) with the kaleidoscope coming in from
   intensity 0.8 to 0.7 of the picture at 1, `segments` 8, `angle` -90, `spin` 4, the centre 0.5, 0.5, as
   `docs/drafts/dmt-kaleido.json` (the lane renumbers it at merge). A row in `docs/drafts/README.md`. Every figure is
   guessed.

## Checks (few)

- Unchanged at its defaults, repeatable, in range: `tests/test_effects.py` finds it. The existing hashes hold.
- What it does: at `kaleido` 1, `segments` 8, `spin` 0, a pixel in the kept wedge is the input's; a pixel at the same
  distance mirrored across a wedge line shows the same input pixel (within rounding); the picture is the same after
  turning it by `720 / segments` degrees about the centre (allowing for the frame's edges).
- `spin`: the pattern repeats when it has turned by `720 / segments` degrees, so the frames at `t` and at
  `t + 720 / (segments * spin)` seconds are the same within rounding (away from the frame's edges).
- Flashing: at the top of its ranges (`spin` 30, `segments` 16, `kaleido` 1) over 96 frames of the photograph pan
  (`pan()` in `tests/test_visual_acuity_enhancement.py`) and over the disc: no block flashes more than the input's own
  worst block plus 1, and under 2.5.
- The page within 2 levels, as above. Keep rows in shared files (`web/effects/index.js`, `web/tests/ui.test.mjs`,
  `docs/TESTS.md`, `docs/drafts/README.md`) together; another lane edits them too. `web/effects.json` is written only by
  `uv run sensorium effects --json --output web/effects.json`.
- The tests of what you touched and the quick ones before a commit (`CLAUDE.md`, "Checks"); CI runs the whole suite.
  Read the run on your head commit and give its conclusion and SHA.

## Look

Stills under `docs/reports/FX-29/` as JPEGs under 400,000 bytes: the photograph at `kaleido` 1 with 4, 8 and 16
segments; the scene test picture at 8; the draft at intensity 0.8, 0.9 and 1 on the photograph. A clip,
`out/fx29/kaleido.mp4` in your worktree: the pan (`pan()` at 24 a second, 12 seconds) through `dmt-6.json` and
`dmt-kaleido.json` side by side at intensity 1, counted with `uv run sensorium flash`.

## Report

`docs/reports/FX-29.md`, short. Rows in `docs/EFFECTS.md` (the `scene-mirroring` row: what is built and what is not),
`web/README.md`, `docs/TESTS.md`, a `SETTINGS` entry in `tools/readme_pictures.py` if the grid shows the new mode.
