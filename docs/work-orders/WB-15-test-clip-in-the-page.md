# WB-15: a test video made in the page

> **Status 2026-12-02:** written, read by `sn-reader` and mended. Asked for by the owner through the orchestrator on
> 2026-12-02.

**Branch:** `wb-15-test-clip-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. If the budget runs out, stop after a step that passes and report.

## Decides

Whether a visitor can try the effects on something that moves without bringing a file. The page gets a button, "Try
the test video", that plays a clip the page makes itself, by the same path as a visitor's video. No video or sound file
is committed (`tests/test_rules.py` fails if one is), so the clip is made frame by frame, in script, from a photograph.

## What was found before writing this

- The page's test picture today is `web/sample.png`, the synthetic `scene` (256 by 192). The photograph of
  `docs/images/` (`source.png`, 640 by 360, CC0 1.0, its source and licence in `docs/images/README.md`) is not under
  `web/` and so is not on the published site. This order adds a copy, `web/photo.png`.
- `source.png` carries a colour profile (an `iCCP` chunk). Pillow ignores it and a browser may apply it, so the two
  could read different numbers. The copy is written without it: the same pixels, no colour chunk.
- A clip made in the page cannot be a `<video>` element without a file. Recording a canvas (`MediaRecorder`) would give
  a lossy file with frame times nobody chose, and could not be held to the Python. So the clip is an object with the
  same interface as `Clip` in `web/lib/video.js`, and gives each frame as pixels worked out in script. `web/app.js`
  plays it through the code it plays a video through.

## The clip

Every number here is the clip's definition. The page's module and the Python helper both follow it.

- **Size and time:** 640 by 360, 24 frames a second, 240 frames, 10 seconds. Frame `i` is at `i / 24` seconds, and
  that is the `seconds` the effects are given, as `sensorium render FOLDER --fps 24` gives frame `i`. It loops: after
  frame 239 comes frame 0.
- **The slide:** frame `i` is `frame_at(photo, 640, 360, u)` of `tools/make_test_clip.py` (a slide by 0.1 of the
  view's height and an enlargement of 5 percent, bilinear, the edge repeated), with `u` going there and back so the
  loop has no jump: `u = t / 5` for `t = i / 24` up to 5 seconds, and `u = (10 - t) / 5` after. Read `frame_at` whole
  and do what it does, number for number, in 64-bit floats, with `np.rint` as round half to even (as
  `roundHalfEven` in `web/effects/visual-noise.js`).
- **The disc:** something must move within the picture, or tracers have nothing to follow. A disc like the one of
  `sensorium.synth.disc` goes round over the photograph, once every 5 seconds (twice in the clip, so the loop has no
  jump): angle `a = 2 * pi * t / 5`, centre `cx = 320 + 0.3 * 640 * cos(a)`, `cy = 180 + 0.3 * 360 * sin(a)`, radius
  `r = 0.08 * 360`. Its colour is `synth.disc`'s as bytes, `(255, 217, 76)` (`_to_uint8` of `(1.0, 0.85, 0.30)`). Its
  edge is soft, so that a last-place difference in `cos` between the Python and the browser cannot flip a pixel: at
  pixel `(x, y)` (whole numbers, as `synth._grid` gives them) with `d = sqrt((x - cx)^2 + (y - cy)^2)`, the cover is
  `c = min(1, max(0, r + 0.5 - d))`, and the byte is `rint(f * (1 - c) + colour * c)` with `f` the byte `frame_at`
  gave. It is painted over the slid photograph, after `frame_at`'s own rounding.
- **One choice, not two.** A single clip holds both the slide and the disc: the slide moves the whole picture slowly,
  and the disc gives tracers and the flash count something fast. A second choice ("sliding photograph" alone) would
  double the tests for little a visitor would see. The lane's judgement; the orchestrator can ask for the second.

## Files

May touch: a new `web/photo.png`; a new `web/lib/test-clip.js`; `web/lib/video.js` (only to add what step 3 says);
`web/lib/api.js` (only the test hook of step 5); `web/app.js`, `web/index.html`, `web/style.css`; new test files and
helpers in `web/tests/` (a Python helper must have `run(argv)`, and must not be named `test_*.py`), and existing
tests in `web/tests/` only where this order changes what they read (say which in the report); `web/README.md` (the
files table, the video section and a new section on the test video); `CLAUDE.md` (the tests' table only);
`docs/reports/WB-15.md` and `docs/reports/WB-15/`.

May not touch: any effect module, `web/lib/render.js`, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/profile.js`,
`web/lib/gpu.js`, `web/effects.json`, anything under `sensorium/`, `tests/`, `tools/` (read `make_test_clip.py`;
import it from the helper), `web/profiles/`, `docs/images/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **The photograph.** Write `web/photo.png` from `docs/images/source.png` with Pillow, the same pixels and no `iCCP`,
   `gAMA`, `cHRM` or `sRGB` chunk: `Image.open(...).convert("RGB").save("web/photo.png", optimize=True,
   icc_profile=None)` (without `icc_profile=None` Pillow writes the `iCCP` chunk again: the reader tried it). It is
   538,281 bytes and must stay under 1 MiB. Add it to `web/README.md`'s files table with the photograph's title, its
   source address, the author as the Commons page gives it and its licence, as `docs/images/README.md` gives them, and
   how the copy was made.
2. **The frames.** `web/lib/test-clip.js` reads `photo.png` (a relative address, as `sample.png` is read today, and
   through `decodePicture` of `web/lib/image.js`, the page's reading path; an import of it is fine) into pixels once,
   on first use, not at the page's start, and makes frame `i` as "The clip" says. It keeps the last frame it made, so a redraw does not make it
   again. Making a frame must not touch the graphics card (it is plain arithmetic on the bytes).
3. **The clip object.** `TestClip` in `web/lib/test-clip.js` has what `web/app.js` uses of `Clip`: `width`, `height`,
   `duration` (10), `time`, `paused`, `frameTime`, `grab()` (an `ImageData` of the frame on show, alpha 255), `play()`,
   `pause()`, `seek(seconds)`, `watch(callback)` and `dispose()`, with the same meanings as `Clip`'s comments give
   them. `web/app.js` listens to `clip.video` for `play`, `pause` and `seeked`: give both classes a property `events`
   (for `Clip` the video element itself) and make `web/app.js` listen on `clip.events`, so that nothing calls a thing
   that is not a video a video. Its clock:
   - the frame on show is a whole frame: `frameTime` and `time` are always `i / 24` for the frame `grab()` gives. The
     index on show changes only in two places: the animation-frame step inside `watch`, and `seek`. `frameTime`,
     `time` and `grab()` read it and never work it out from the clock, so that `web/app.js` (which calls `grab()` and
     then reads `frameTime`) cannot pair one frame's pixels with the next frame's second;
   - playing, the index is `(start + floor(elapsed * 24)) % 240`, `elapsed` the seconds of `performance.now()` since
     `play()` or since a seek while playing, and `start` the index at that moment (both are taken again then);
     `pause()` freezes the index on show; frames the page is too slow to draw are skipped, as a video's are; `watch` calls back
     on an animation frame in which the index has changed, once, for the newest frame, and never twice for one index
     in a row unless a seek came between;
   - `seek(seconds)` goes to frame `min(239, max(0, floor(seconds * 24 + 1e-9)))`, fires `seeked` on `events` after
     the frame there is ready, and the next `watch` call is for that frame;
   - `play()` and `pause()` fire `play` and `pause` on `events`; it never ends, so the Play button never sees an end;
   - `grab()` returns a new `ImageData` each call (a copy of the kept frame), so a caller that changes it changes
     nothing kept; `testFrame` likewise.
   - At the loop the second goes back (frame 0 after 239). The page already treats a second that goes back as playing
     on from the end (`renderClipFrame`), so tracers' memory starts again there, as after a visitor's video plays on
     from its end. Say so in the README.
4. **The page.** A button "Try the test video" (`#test-video`) beside "Choose a picture or a video". It loads the clip
   as `loadPicture` loads a video, with `state.pictureSeq` taken before the photograph is read and checked after, as
   `loadPicture` does (`web/app.js`, about lines 343 and 365), so that a double click or a file chosen while it reads
   leaves one clip and the newest choice (the same release of what was loaded before, the same transport controls, the same
   fresh start of the guard and of the counts, the same `save-video-note`), and the clip starts paused at frame 0, as a
   chosen video does. Choosing a file afterwards releases it. Beside the picture while the test video is loaded, in a
   new element `#test-video-note` (in view on a phone, as `#guard-note` is), the page says what it is, in the README's
   plain words, short, inside `#stage` beside the guard's notes, with `overflow-wrap: anywhere` as `#guard-note` has
   (the address has no place to break): a test video made in the page, frame by frame, from a photograph, "Path through moss into
   Gullmarsskogen ravine" by W.carter, CC0 1.0, from Wikimedia Commons (the address as text, not a link), slid and
   enlarged slowly with a yellow disc going round, 10 seconds, looping, and no sound. The button is at least 40 pixels
   high.
5. **A test hook.** `window.sensorium.testFrame(i)` returns a Promise of frame `i` as an `ImageData` (it reads the
   photograph on its first call), through the same code
   `TestClip` uses, so tests can feed `clip(...)` the same frames. Document it beside `clip` in the API's comment.

## Measure

Milliseconds to make one frame in script (median of 20 after 5 warm-ups) and, with no effect chosen, frames drawn a
second while the clip plays for 5 seconds. Name the browser and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes (it checks no video file is
committed). Each new test is checked by breaking the code it covers, and the report lists each break and what caught
it. The bound against the Python is WB-03's: at most 2 levels in any channel of any pixel, under 0.5 on average.

A Python helper `web/tests/testclip.py` (with `run(argv)`, arguments `FOLDER FIRST COUNT`) writes frames `FIRST` to
`FIRST + COUNT - 1` of the clip as PNG files named by their place in the folder from 0, zero-padded (`0000.png`), since
a folder render sorts by name and times a frame by its place: it imports `frame_at` from
`tools/make_test_clip.py` (by path; `tools/` is not a package), reads `web/photo.png` with Pillow, and paints the disc
as "The clip" says, in NumPy (`np.sqrt` of the sum of squares, not `np.hypot`).

- **The photograph:** `web/photo.png` has the pixels of `docs/images/source.png` exactly (Pillow, both), no colour
  chunk (read the file's chunk list), and the page reads the same bytes from it as Pillow does (draw it through the page's reading path with no
  effect and compare every byte).
- **The frames are the Python's:** `testFrame(i)` for `i` in 0, 1, 23, 60, 119, 120, 121, 180 and 239 is the helper's
  frame `i`, every byte the same. The reader ported the arithmetic to script in 64-bit floats and got no byte
  different on these nine frames. A break of the slide (`u` one way only), of the disc's speed and of the rounding
  (`Math.round` for half to even) must each fail it; the rounding break differs by one level in 246 to 892 bytes of
  frames 0, 60, 120 and 180 (the reader's count), so a bound of 1 level would not see it.
- **Repeatable:** the same index gives the same bytes when made twice, after other frames, after a loop, after a seek
  from elsewhere, and in a second page load.
- **Held to the Python through the effects:**
  - the frames 0 to 48 of the helper, as a folder, through `web/profiles/ketamine.json` at 0.5 and 1 with
    `sensorium render FOLDER --fps 24` (tracers needs the frames in order), against `clip(...)` fed `testFrame(0..48)`
    at `i / 24` seconds with the Python's seeds: every frame within the bound;
  - frames 60, 119 and 120 through `tests/profiles/waves.json` at 1 (its waves move with the seconds; it has no
    memory, so each frame can be rendered on its own with `web/tests/render_at.py PICTURE PROFILE 1 SECONDS OUT` at
    `SECONDS = i / 24`), against `clip(...)` at `i / 24` seconds;
  - **through the page's own controls:** the test video loaded by its button, with `tests/profiles/waves.json` and the
    intensity slider set to 1 (the page starts at 0.5), paused and moved by the position slider to the time of frames 0, 60 and 119: what the page draws is the Python's
    render of that frame (`render_at.py` at `i / 24` seconds, as above; a folder starting at frame 60 would draw it at
    0 seconds), within the bound. A seek lands on its frame exactly, so no neighbouring
    frame is accepted (unlike `closestFrame` for a recorded video): say so in the test.
- **The same path as a video:**
  - played for 3 seconds through the counting effect of the video tests (`registerCounter` and `counterProfile` in
    `web/tests/`, which record each frame's `seconds` in `__frames`), frames are drawn with rising seconds, each a
    whole multiple of 1 / 24 (`abs(s * 24 - round(s * 24)) < 1e-9`); and played with `web/profiles/ketamine.json`,
    the trails of tracers are drawn (the picture differs from the render of the same frame without tracers);
  - a pause and a slider moved twice redraws the same frame (`repeat`) at its own second;
  - played across the loop: moved by the slider to about 9.5 seconds and played (through the counting effect) until
    the drawn second goes back. The first drawn second after the wrap is below the one before it, the session is made
    again (`__creates` up by one) and the new session's first frame has index 0, as
    `web/tests/tracers-video.test.mjs` shows a jump (about its line 288). Do not ask for exactly 239 and then 0: a
    slow page skips frames;
  - the guard: the made-up flashing effect of `web/tests/guard-page.test.mjs` (4 flashes a second, its tick box
    ticked) through the test video makes `#guard-note` show and `data-damp` fall below 1; the test video with no
    effect never shows `#video-flash-note`.
- **The clip's own flashing:** `sensorium flash` (or `flash.count` through a helper) on all 240 frames of the helper at
  24 a second: report the worst block a second, and assert it is at most 1.5 (the reader measured 1.5, in the second
  from 0.62 seconds, with no block area over the line, and the same over two loops back to back). Without effects the
  page's counter on the same frames agrees with it within a frame, as `web/tests/flash-clip.test.mjs` holds.
- **Loading:** choosing the test video after a picture, a picture after the test video, and the test video twice each
  leave one clip, the transport shown or hidden as for a video, and the guard started afresh.
- **The words:** `#test-video-note` shows the title, the author, CC0 1.0 and the source address while the test video is
  loaded and is hidden otherwise.
- **On a phone:** in a new test file, at 320 by 568, 360 by 640 and 390 by 844, with the test video loaded: nothing
  scrolls sideways, the picture stays in view and on top, the button is at least 40 pixels high, and
  `#test-video-note` is inside the screen with the picture.
- **No request leaves the page** with the test video playing, and **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-15/`: frames 0, 60, 120 and 180 of the clip as the page makes
  them, and the same frames through `web/profiles/ketamine.json` at 0.5 from the page beside the Python's, labelled.
  They show only the photograph and the disc. Say what each shows and not whether it is plausible.

Flashing: the clip moves, and the disc crosses blocks. Its own count is above; the effects' clips are counted by the
page as a video's are. No clip is shown to a person before it is counted.

## Report

`docs/reports/WB-15.md`, on the order's branch, in the builder's fixed form with the full tables.
