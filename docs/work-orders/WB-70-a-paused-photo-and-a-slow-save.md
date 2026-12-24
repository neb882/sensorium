# WB-70: a paused photo is drawn sharp, and saving one says so

> **Status 2026-12-24:** read against the code and mended from what the reader measured. It starts once WB-68 is merged, which changes the same functions.

**Branch:** `wb-70`, from `ccr-3336c323-o8d9o0`. **For:** the builder of WB-66, on Opus 5.6. **Budget:** one hour.

## Decides

WB-66 made a chosen photo play. Its review found nothing wrong and left two losses for a visitor, and tests that miss a break.

1. "Auto" makes the picture smaller while it plays, down to 480 pixels on the longer side on a slow device, and a photo that is then paused stays that small.
   Before WB-66 a chosen photo stood at its own size.
2. "Save picture" draws the photo when it is pressed. In software that took 3.5 to 13 seconds for a phone's photo at the size the list opens on, and 17 to 99 at full size (`docs/reports/WB-66.md`), and the page stands still with no word.

## Files

May touch: `web/app.js`, `web/lib/still-clip.js`, `web/index.html` and `web/style.css` only for the line of step 2, `web/tests/still-clip.test.mjs`,
`web/tests/save-panel.test.mjs`, `docs/page/` where it speaks of a photo, `docs/reports/WB-70.md`.

## Do

1. A photo on "Auto" that has stood paused for half a second is drawn once more, the same second, drawn alone as "Save picture" draws it (a session of its own: no trails, nothing of `settle`), off the screen and then shown, with the flash guard's softening as it stood, no more than 1280 pixels on the longer side. The play's own session is not given up. A later change draws at Auto's size and the half second starts again. Nothing is redrawn while Compare or "Eyes closed" is held, or while the graphics are lost. Play goes on at the size
   Auto had. A drawn size chosen by hand stays as chosen. Where the device cannot draw the larger one, the smaller stays and nothing is said. `docs/page/video.md` says that the paused, sharper picture has no trails.
2. Pressing "Save picture" on a chosen photo shows "Saving the picture..." in a line of its own with `role="status"` (not `#message` or `#save-note`), waits for a frame to be painted, then draws. The words go and the button comes back in a `finally`, and a file that cannot be written is told in a line. `draw()` and `holdBack()` set the button themselves, so they leave it off while a save is under way.
3. Tests for what the review broke without one failing: a save lets go of its large textures (`api.gpu.trim()` after `drawPhoto`); a photo moved with Right while it waits is no longer drawn alone
   (`seek` clears `fresh`); `pause` adds to `counted`; `dispose` lets the photo's bytes go; the drawn height is rounded and not cut; a saved photo's closed-eyes values are those of the second on show (no draft has a wave in `closed.effects`, so the test loads a profile that has one).

## Done when

- Each of the six in step 3 has a test that fails with that one break. Name the test for each in the report.
- A page test holds step 1: a photo played at a small size, then paused, is drawn larger within two seconds, and playing on goes back to the small one. One holds step 2: an animation frame and a task pass between the words appearing and the draw of the saved picture, and it fails with the wait taken out; a second press meanwhile, with the photo playing, gives one file. Mend 'Auto counts a slow save as nothing' so that the slow frame still lands on the save's draw, and show that it fails without `state.keepUp?.resized` in `drawPhoto`.
- `node --test` on `still-clip`, `save-panel`, `draw-size`, `ui`, `seeing` and `prepare` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`.
