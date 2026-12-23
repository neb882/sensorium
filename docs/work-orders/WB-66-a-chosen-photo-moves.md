# WB-66: a photo a visitor chooses moves

> **Status 2026-12-23:** written, being read against the code before it goes out.

**Branch:** `wb-66`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

A photo is probably the first thing a visitor on a phone puts in, and it is the one thing on the page that stands still. `draw()` in
`web/app.js` gives a picture 0 seconds and draws it again only on a change, so breathing, drifting, crawling ridges, figures that walk
and the flight through DMT's rooms never show on it. The effects already take their seconds, and the "Eyes closed" button already
moves over a still. No record decides against it.

## Files

May touch: `web/lib/still-clip.js` (new), `web/app.js`, `web/index.html`, `web/style.css`, `web/tests/still-clip.test.mjs` (new), the page
tests that choose a picture and say today that nothing moves, `docs/page/video.md`, `docs/page/saving.md`, `docs/page/tests.md`,
`web/README.md` (its table of `lib/`), `tools/ci_shards.py` only if the new test file has to be named there.

May not touch: any effect, any profile, the renderer's arithmetic, `web/lib/flash*.js`, the rating page.

## Do

1. **A clip made of one picture.** `StillClip` in `web/lib/still-clip.js`, with the members `TestClip` (`web/lib/test-clip.js`)
   gives, in the same meanings. `grab()` gives the photo, the same bytes each time. Its time runs on without an end and without a loop, so no
   effect meets a seam. Frames are 24 a second on the animation frame, and one the page is too slow for is skipped.
2. **Every picture a visitor chooses or drops opens as one,** and plays at once. The sample picture behind
   `sensorium.start` = `still` stays a still as it is now, and so does `window.sensorium.render`.
3. **What the visitor sees.** The play and pause button, with no position slider and no time. Paused, the photo stands at the
   second it was paused on. Space and the other keys do what they do for a video. Where the device asks for reduced motion the
   photo waits, drawn, for a press of Play, as the opening scene does. "What am I seeing", Compare, "Another version", "Eyes closed" and Tune work as over a video.
4. **Speed.** A phone's photo is 12 megapixels. While it plays it is drawn within "Drawn at", Auto included, as a chosen video is.
   Decode and shrink it once, not each frame, and take nothing up again to the graphics card that has not changed if that is a small change.
5. **Saving.** "Save picture" gives the photo at the size it gives today, at the second on show. "Save video", the course (Come up, Come
   down) and sound are not offered for a photo in this order: say "not built yet" in `docs/page/saving.md` and nowhere on the page.
6. **Flashing.** It has a time now, so what guards a video guards it: in "Reduce flashing" the guard acts on it, and behind the notice
   nothing moves. Leaving it for a camera and stopping the camera brings the photo back.

## Done when

- `node --test web/tests/still-clip.test.mjs` holds: a chosen photo's canvas changes over two seconds at intensity 1 with no press;
  at intensity 0 it is the photo exactly, at every second; paused, two reads a second apart are the same bytes; with reduced
  motion asked for it does not move until Play; in "Reduce flashing" the guard's state changes as it does over a video; "Save
  picture" of a photo larger than the drawing size has the photo's own size; a photo chosen while another plays leaves
  one clip running, and nothing in the console.
- Each of the first two is shown to fail once with the code it covers broken. Say how in the report.
- `node --test` passes on every page test that chooses a file (`grep -l setInputFiles web/tests/*.mjs`), and on `opening`, `ui`,
  `closed-eyes` and `phone`. A test changed because a photo now moves is listed with the reason. None is weakened.
- The quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with the milliseconds a frame for a photo of 4000 by 3000 on psilocybin at 1 under Auto and
at full size, and the memory the page holds with it. Commit under `docs/reports/WB-66/` one phone-sized screenshot of a photo
playing. Use a picture from `web/scenes/` made larger as the photo.
