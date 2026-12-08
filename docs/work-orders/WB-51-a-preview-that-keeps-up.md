# WB-51: a preview that keeps up with the video

> **Status 2026-12-08:** built and merged into the session branch (c6576aa; CI green on 3eef566). A known limit since WB-53: a video whose loop is shorter than about three of the page's draws is never judged.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-51`, from the commit this order is on.

**Why.** The owner saw the picture of a playing video lag far behind a saved render. The page draws a frame only when
the one before it is done (`Clip.watch`, `web/lib/video.js`), so a slow device skips frames. It already has a cure, the
"Drawn at" list under Tune (WB-29, `web/README.md`, "The size it is drawn at"), but a visitor has to know to use it. The
page should use it by itself. A note under the picture says the preview may fall behind (`#preview-note`, since
3eab88b); this order makes that happen less.

## What it does

This is a look order: it gives the intent and the bounds. Figures inside the bounds are yours to choose and try. Say
which you chose, and what you measured, in your last message. Every figure is guessed.

1. **A new first choice, "Auto", the default.** `#draw-size` gains `<option value="auto" selected>Auto</option>` before
   "Full"; 1280 is no longer `selected`. The three fixed choices do what they do today and are never changed by the page.
2. **Auto starts where today's default does,** a cap of 1280 on the longer side, **and steps down when the play falls
   behind**: 1280, 960, 640, 480. That is three steps at most, and it goes no lower than 480. A rung that would not
   change the drawn size is not a step: a video of 800 by 450 goes from its own size to 640 and then 480, and a video
   within 480 never steps and never changes the note.
3. **Falling behind** is judged from the frames the video showed against the new frames the page drew, over a window of
   the play. The bounds:
   - a video drawn at five in six of its frames or more never steps down, whatever its own rate;
   - a video drawn at under half of its frames and under 10 new frames a second steps down within about 3 seconds of
     judged play, even when the page draws fewer than one frame a second (so the judgment cannot wait for some count
     of draws). The page draws inside the callback of `Clip.watch`, so the module is fed only when a draw ends: "within
     about 3 seconds" means 3 seconds and the draw in progress. Count the frames shown from the feed before, not from a
     point inside a second that is not judged;
   - between the two it is your choice.
   - Nothing is judged while the video is paused or sought, while the tab is hidden, in the first second after play
     starts, or in the first second after a change of size (a new size makes a new session, and its first frame is
     slow). `watchClip` (`web/app.js`) already listens for `play`, `pause` and `seeked`; add `visibilitychange`.
   - Where the browser has `requestVideoFrameCallback`, its `presentedFrames` counts the frames shown. Elsewhere use the
     video's time and say what you assumed.
4. **It only steps down.** The cap goes back to 1280 when another video is chosen, when the profile changes
   (`adopt`, `web/app.js`), and when the visitor picks "Auto" again after another choice. The intensity moving,
   "Another version" and a single effect shown alone do not put it back.
5. **The note says so.** While Auto has stepped down, `#preview-size` reads, in our plain words, that the picture is
   drawn smaller (give the size, as `640 by 360`) so that it keeps up, and that "Save video" draws at the size its own
   panel gives.
   Before any step it reads as today. The words do not change on every frame (a reader of the screen hears each change).
6. **Not for the camera, a still picture or the test video** (512 by 288, which has no list). The camera shows the
   list: under Auto it is drawn at a cap of 1280 and never steps. Both places that read the list as a number
   (`show` and the list's `change`, `web/app.js`) must give Auto its cap: `Number('auto')` is not a number, and
   `Clip.limit` would take it for no cap. "Save video" is not touched: it draws at the size its own panel says.
7. **The remembered size.** The page keeps the list's value in `localStorage` (`remember`, `applyRememberedBoxes`,
   `web/app.js`). A `size` kept before this order was never a choice against Auto, so it is not read: keep the value
   under a new key, `drawSize`, ignore `size`, and stop writing `size`.
8. **`?timing`** (WB-29) keeps working and gives the size drawn at, as it does.

## How it is built

- The judgment is a small pure module, `web/lib/keepup.js`: it is fed what happened (the frames shown and a new frame
  drawn; play starting, a pause, a seek, the tab hidden or shown, a change of size; each with its time) and answers
  whether to step down. No DOM, no clock of its own, so that
  node tests it with no browser.
- `web/app.js` feeds it from the play loop and applies a step with `Clip.limit`, as the list's own change does.
  `Clip.watch` may pass its callback the count of frames shown; change nothing else about it.

## Checks

1. **The module, in node** (`web/tests/keepup.test.mjs`, no browser): each bound of point 3 as a case, with made
   times: full rate never steps; five in six never steps; 9 a second steps within 3 seconds; one draw every 2 seconds
   steps within about 3 seconds of play; a video of 8 frames a second drawn at every frame never steps; nothing is
   judged across a pause, a seek, a hidden tab, the first second of play or the first second after a change of size;
   three steps and no fourth; a video within a rung skips it, and one within 480 never steps.
2. **The page falls behind and steps down** (`web/tests/draw-size.test.mjs`): a made video of 1280 by 720, the LSD
   draft at 1, Auto. The tests' Chromium draws WebGL in software (about half a frame a second at this size), so the
   canvas becomes narrower than 1280 within the bounds, and `#preview-size` gives the new size.
3. **A fixed choice holds:** the same play with 1280 chosen keeps a canvas 1280 wide for as long as check 2 took, twice over.
4. **The cap goes back** on a new video and on a change of profile, and not on a move of the intensity. Pause the
   video before the canvas is read, or the page may step again.
5. **The remembered size:** a stored `size` of `640` is not applied (Auto is shown); a stored `drawSize` of `640` is.
6. **Other tests change only where this order moves what they pin.** `web/tests/comfort.test.mjs` pins the kept keys
   (`size` becomes `drawSize`), the default of `#draw-size` (`1280` becomes `auto`) and a junk `size` (make it a junk
   `drawSize`). `draw-size.test.mjs` pins the same default. A test that plays a large video and relies on 1280 chooses
   1280 itself: in `draw-size.test.mjs`, the play of the 1920 by 1080 clip, the `?timing` line and the sound test.
   `web/tests/measure_live_play.mjs` is a measure, not a test: make it choose 1280 for its 1280 by 720 clip too.
7. Intensity 0 with Auto is the video's frame at the drawn size, as with a fixed choice, before a step and after one.
   To reach a step, play the LSD draft at 1 until the canvas narrows, then set the intensity to 0.

## Documents

- `web/README.md`: "The size it is drawn at" (Auto, the rungs, the bounds you chose, what puts the cap back) and
  "Saving a video" where it speaks of the note.
- `docs/TESTS.md`: the row of `draw-size.test.mjs`, and a row for `keepup.test.mjs`.
- Nothing else. The main session writes PLAN, LOG, PROGRESS and CLAUDE.md.

## Allowed files

`web/lib/keepup.js` (new), `web/lib/video.js`, `web/app.js`, `web/index.html`, `web/style.css` only if the note needs
it, `web/tests/keepup.test.mjs` (new), `web/tests/draw-size.test.mjs`, `web/tests/measure_live_play.mjs`, `web/tests/comfort.test.mjs`, any other
test that turns out to pin the default or the kept keys (say which and why), `web/README.md`, `docs/TESTS.md`.

Stop and say so if a bound cannot be met, or if two of them disagree.
