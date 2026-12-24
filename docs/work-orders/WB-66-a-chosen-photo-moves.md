# WB-66: a photo a visitor chooses moves

> **Status 2026-12-24:** built, reviewed and merged into the session branch. What the review left is in WB-70.

**Branch:** `wb-66`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** five
hours. Stop and report when the checks pass or the time is out.

## Decides

A photo is probably the first thing a visitor on a phone puts in, and it is the one thing on the page that stands still. `draw()` in
`web/app.js` gives a picture 0 seconds and draws it again only on a change, so breathing, drifting, crawling ridges, figures that
walk and the flight through DMT's rooms never show on it. The effects already take their seconds, and the "Eyes closed" button
already moves over a still. No record decides against it.

## Files

May touch: `web/lib/still-clip.js` (new), `web/app.js`, `web/index.html`, `web/style.css`, `web/tests/still-clip.test.mjs` (new),
`tools/readme_screenshots.mjs` (it waits for the transport to be hidden after it chooses a picture), `docs/page/video.md`,
`docs/page/saving.md`, `docs/page/timing.md`, `docs/page/flashing.md`, `docs/page/tests.md`, `web/README.md` (its table of `lib/`), and
any page test or test helper that chooses a picture and fails, or no longer tests what it says, because the picture is now a clip.
One that read `lastRender()` after choosing a picture reads the canvas instead, with reduced motion emulated so that the photo waits
at second 0. Its comparison and its bound stay as they are, and that is not a weakening.

May not touch: any effect, any profile, the renderer and the API (`web/lib/render.js`, `web/lib/api.js`), `web/lib/flash*.js`, the
rating page.

## Do

1. **A clip made of one picture.** `StillClip` in `web/lib/still-clip.js` has `still` (true), `duration` 0, `width` and `height` (the
   photo's), `file`, `limit()`, `drawWidth` and `drawHeight` (as `Clip` in `web/lib/video.js` means them), and `time`, `frameTime`,
   `paused`, `events`, `grab`, `play`, `pause`, `seek`, `watch` and `dispose` as `TestClip` (`web/lib/test-clip.js`) means them. It has
   no `makeSound`, `maker` or `place`. Its time runs on without an end and without a loop, so no effect meets a seam. Frames are 24
   a second on the animation frame, one the page is too slow for is skipped, and `watch` passes its frame count, so that Auto
   counts 24 a second. The photo is decoded and shrunk once, not each frame.
2. **Every picture a visitor chooses or drops opens as one,** and plays at once. The sample picture behind `sensorium.start` = `still`
   stays a still as it is now, and so does `window.sensorium.render`.
3. **No course.** Over a still clip `courseSpan()` and `passSpan()` give zeros, `courseLoopCount()` gives 1, and `showRise` hides both
   lists and the "0.32 of" figure, as for a picture. (A duration of `Infinity` gives an intensity of NaN.)
4. **What the visitor sees.** The play and pause button. `#position`, `#time`, `#save-video`, `#save-video-note` and
   `#preview-note` are hidden, and no line on show calls the photo a video. Left and Right move its second by 5, not below 0 and
   with no top. Paused, it stands at the second it was paused on. Answering the flash notice plays a chosen photo. Where the
   device asks for reduced motion it waits, drawn, for a press of Play. After the camera is stopped the photo comes back from
   second 0, playing unless reduced motion is asked for. `going` in `loadTestVideo` is false over a still clip, so that a scene's button
   opens it as it does today after a picture. "What am I seeing", Compare, "Another version", "Eyes closed" and Tune work as over a video.
5. **Speed.** A phone's photo is 12 megapixels. While it plays it is drawn within "Drawn at", Auto included, as a chosen video is.
6. **"Save picture"** draws the whole photo once through `api.renderParsed` at the second on show, with the sliders, version, eyes and
   flash box as they are, then calls `draw()` again. The file has no trails and none of the slow swell of `settle`, and
   `docs/page/saving.md` says so. "With the original beside it" uses the whole photo as the original. The list of sizes, that box
   and `saveHeight` treat a still clip as a picture. "Save video" and sound for a photo are not in this order: "not built yet" in
   `docs/page/saving.md`, and nothing about it on the page.
7. **Flashing.** It has a time now, so what guards a video guards it: in "Reduce flashing" the guard acts on it, and behind the
   notice nothing moves.

## Done when

- `node --test web/tests/still-clip.test.mjs` holds:
  - with a first visit's settings (`openPage` with `course: null`), a chosen photo's canvas changes over two seconds at intensity 1
    with no press, it is drawn at intensity 1, and there is no list of courses, no position, no time and no "Save video";
  - at intensity 0 a photo within the drawing size is on the canvas exactly, at seconds 0, 1 and 2;
  - paused, two reads a second apart are the same bytes; with reduced motion asked for it does not move until Play;
  - in "Reduce flashing", with the made-up flasher of `web/tests/uitools.mjs` ticked, `data-damp` falls below 1 and `#guard-note` shows;
  - "Save picture" of a photo larger than the drawing size has the photo's own size, and at intensity 0 is the photo exactly;
  - after the camera is stopped the photo is back; a photo chosen while another plays leaves one clip running; nothing in the
    console through all of it.
- Each of the first two is shown to fail once with the code it covers broken. Say how in the report.
- `node --test` passes on every file of `grep -lE 'setInputFiles|choosePicture' web/tests/*.test.mjs`, and on `opening`, `ui`, `closed-eyes` and
  `phone`. The `loadTestVideo` helpers wait for `#transport` and for one more draw, which over a playing photo are both true already:
  make them wait for the scene itself. List every test changed, with the reason. None is weakened.
- The quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`, with the milliseconds a frame for a photo of 4000 by 3000 on psilocybin at 1 under Auto and
at the largest "Drawn at", and the resident memory of the browser's renderer and GPU processes with it open. Commit under
`docs/reports/WB-66/` one phone-sized screenshot of a photo playing. Use a picture from `web/scenes/` made larger as the photo.
