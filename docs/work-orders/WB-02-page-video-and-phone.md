# WB-02: video in the page, the phone layout and the look

> **Status 2026-12-01:** done and merged after two rounds. Report: `docs/reports/WB-02.md`. A reviewer on another model
> found a blocker in round 1 (a paused redraw handed effects a time that ran backwards).

**Branch:** `wb-02-page-video-and-phone`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. If the budget runs out, stop after a part that passes and report.
The phone layout comes before video.

## Decides

Whether the page can be used on a phone, and whether it plays a video through the render. The page is
published at <https://neb882.github.io/sensorium/>. At 360 pixels wide it scrolls sideways, and the picture
sits below all the controls, so a slider cannot be moved and the picture watched at once
(`docs/reports/WB-01.md`).

## Files

May touch: `web/app.js`, `web/index.html`, `web/style.css`, `web/lib/image.js`, a new `web/lib/video.js`,
`web/lib/render.js` (only what a video's frames need), `web/README.md`, new test files in `web/tests/` and its
helper files, `docs/reports/WB-02.md` and `docs/reports/WB-02/`.

May not touch: `web/effects/`, `web/lib/api.js`, `web/lib/profile.js`, `web/lib/gpu.js` (ask if it lacks
something), `web/effects.json`, anything under `sensorium/`, `tests/`, `web/profiles/`, `CLAUDE.md`,
`.github/`. Another builder is adding effect modules and changing `web/lib/api.js` at the same time. The
orchestrator adds this order's tests to `CLAUDE.md` at the merge.

## Do

### 1. The phone layout

- At 360 pixels wide: one column, no sideways scroll, with a long entry in the profile list (today:
  "ketamine (needs effects this page does not have yet)") and with any profile loaded.
- The picture stays in view while the controls under it scroll, so that a slider can be moved and the picture
  watched. It takes at most half the screen's height.
- Every button, slider, list and tick box is at least 40 pixels high, measured as its box on the page, with
  its label where the label is what a finger presses.
- At 1280 pixels wide the two columns stay, as now.
- Light and dark by the device's setting. Text and controls keep a contrast of at least 4.5 to 1 against
  their ground in both.
- Keep it quiet: the picture is the subject. No pictures or fonts of the page's own beyond what is there.
- With no profile, "Reset" and its note are not shown, since there is nothing to go back to.

### 2. Video

- "Choose a picture" becomes "Choose a picture or a video" and takes either. A file dropped on the page is
  taken the same way.
- A video plays through the render: play, pause, and a slider for the position. While it plays, every frame
  shown is drawn through the profile or the chosen effect at the current settings, and moving a slider
  changes the very next frame.
- Use one `Session` (`web/lib/render.js`) for as long as the video, its size and the profile stay the same,
  and hand each frame its number and its time in seconds, so that an effect that depends on time or on
  earlier frames will work when it arrives.
- If the page cannot keep up, it shows the newest frame and skips the rest. It never builds a queue.
- The video's sound plays as it is. Changing sound is not built yet.
- "Save picture" saves the frame on show. Saving a video is not built yet: say so beside the button.
- A file that the browser cannot play is refused with a plain message that names what it can try (MP4 with
  H.264, WebM).
- The object address made for a chosen file is released when another file replaces it.

### 3. Tests, in new files under `web/tests/`

- Test clips are made at test time inside the test browser, by recording a small drawn canvas with the
  browser's own recorder as WebM. No `ffmpeg`, and no clip is committed.
- A video's frames reach the page through the browser's own colour handling, so they are not compared with
  the Python renderer pixel for pixel.

## Measure

- Frames a second the page shows for a 640 by 360 clip through `colour-enhancement`, and through
  `visual-acuity-suppression` at `blur` 0.005, in the test browser. Say that it drew in software.

## Done when

- `npm test` passes here and in CI's `browser` job, with these tests, each checked by breaking the code it
  covers:
  - **No sideways scroll** at 360 by 640 and at 320 by 568, with the published profile list and with a
    profile loaded from a file.
  - **Controls are large enough:** each button, slider, list and tick box at 360 by 640 has a box at least 40
    pixels high.
  - **The picture stays in view:** at 360 by 640, with the page scrolled to its last control, the canvas is
    still within the screen and no taller than half of it.
  - **Two columns** at 1280 by 800.
  - **Contrast:** worked out in the test from the colours the browser reports, for the body text, a button
    and the notice, in light and in dark.
  - **A video plays through the render:** with a recorded clip of a square moving across a ground, the canvas
    differs between two moments a second apart while playing, and stays the same while paused.
  - **The settings act on the next frame:** raising `vividness` while paused changes the canvas.
  - **The position slider** moves the video: the canvas at the start and near the end differ, with the video
    paused.
  - **A file that is not a picture or a video** is refused with the message, and nothing is thrown.
  - **Replacing a file releases the old one's address.**
  - **No request leaves the page** with a video loaded, and **no console errors** during any test.
- For the orchestrator's look, save under `docs/reports/WB-02/` full-page screenshots with the sample picture
  and `tests/profiles/example.json` at intensity 0.5: at 1280 by 800 and at 360 by 640, each in light and in
  dark. And one at 360 by 640 scrolled to the last control. They show only the synthetic sample.

## Report

`docs/reports/WB-02.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurements, the CI run's result and head commit for both jobs, and the screenshots by path with
what each shows. Verified and not verified are kept apart.
