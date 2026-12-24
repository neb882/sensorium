# WB-70: a paused photo is drawn sharp, and saving one says so

> **Status 2026-12-24:** written, not read against the code yet and not started.

**Branch:** `wb-70`, from `ccr-3336c323-o8d9o0`. **For:** the builder of WB-66, on Opus 5.6. **Budget:** one hour.

## Decides

WB-66 made a chosen photo play. Its review found nothing wrong and left two losses for a visitor, and tests that miss a break.

1. "Auto" makes the picture smaller while it plays, down to 480 pixels wide on a slow device, and a photo that is then paused stays that small.
   Before WB-66 a chosen photo stood at its own size.
2. "Save picture" draws the photo when it is pressed. In software that took 10 to 17 seconds for a phone's photo, and the page stands still with no word.

## Files

May touch: `web/app.js`, `web/lib/still-clip.js`, `web/index.html` and `web/style.css` only for the line of step 2, `web/tests/still-clip.test.mjs`,
`web/tests/save-panel.test.mjs`, `docs/page/` where it speaks of a photo, `docs/reports/WB-70.md`.

## Do

1. A photo on "Auto" that has stood paused for half a second is drawn once more, the same frame with the trails it has, no more than 1280 pixels on the longer side. Play goes on at the size
   Auto had. A drawn size chosen by hand stays as chosen. Where the device cannot draw the larger one, the smaller stays and nothing is said. If the trails cannot be had at the
   larger size without drawing the frames before it again, stop at this step, write why in the report, and do the rest.
2. Pressing "Save picture" shows "Saving the picture..." before the draw begins, on the screen and to a screen reader, and takes it away when the file is there or an error is told. The button cannot be pressed twice meanwhile.
3. Tests for what the review broke without one failing: a save lets go of its large textures (`api.gpu.trim()` after `drawPhoto`); a photo moved with Right while it waits is no longer drawn alone
   (`seek` clears `fresh`); `pause` adds to `counted`; `dispose` lets the photo's bytes go; the drawn height is rounded and not cut; a saved photo's closed-eyes values are those of the second on show.

## Done when

- Each of the six in step 3 has a test that fails with that one break. Name the test for each in the report.
- A page test holds step 1: a photo played at a small size, then paused, is drawn larger within two seconds, and playing on goes back to the small one. One holds step 2: the words stand before the draw begins.
- `node --test` on `still-clip`, `save-panel`, `draw-size`, `ui`, `seeing` and `prepare` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`.
