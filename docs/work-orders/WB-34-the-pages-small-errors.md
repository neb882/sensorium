# WB-34: the page's small errors: half floats between effects, and a saved video's frame count

> **Status 2026-12-03:** written by the main session. For Astra (`AGENTS.md`), after WB-32 has merged (it changes `web/app.js`).

**Branch:** `astra-wb-34`, from `origin/main`.

## Do

1. **Half floats between effects.** The page keeps the picture between effects in half floats (`rgba16f`,
   `web/lib/render.js`). `web/tests/draft-dmt.test.mjs` records where that puts dmt-draft's chart 6 levels off the
   Python at intensity 0.25 and 4 at 0.5, magnified by colour-shifting at a bright line, and allows it as found.
   - Measure what full floats between effects (`rgba32f`, where the browser can draw to them) cost in time and
     memory in the test browser and say what share of browsers can.
   - If the cost is small: use full floats where they can be drawn to, half floats elsewhere, and take the allowance
     out of the test for the full-float path.
   - If not: say what would fix it at the source (the order of effects, or a gentler step in colour-shifting).
2. **A saved video one frame short.** The orchestrator's backlog of 2026-12-03 notes a saved video with 299 frames
   where the clip had 300. No report has the details. Reproduce it first with the test video and with a 10-second
   clip at 30 frames a second: count the frames of the saved file with ffprobe. If it reproduces, find the frame
   that is lost (the first or the last) and mend it with a test. If it does not, say so with your counts.

## Checks

A browser test for each mend that fails without it. The whole browser suite in CI.
