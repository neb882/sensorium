# WB-23: the video tests compare with the frame the page drew, and a second video's read is verified

> **Status 2026-12-02:** done by the lane itself (a change to test tools, smaller than an order). Asked for by the
> orchestrator on 2026-12-02 after main's deploy of 2309cb0 failed on `frame-seek.test.mjs` and a branch failed on
> `frames.test.mjs` and `video.test.mjs`, none of them with a change to the page's code.

**Branch:** `wb-23-verified-frame-reads`, from `lane-page`. **Files:** `web/tests/` only, and `CLAUDE.md`'s tests' table.

## Decides

Why the video tests failed now and then on loaded runners, and a mend that holds there rather than failing less often.

## What was found

| Failure | What it was |
|---|---|
| `frame-seek.test.mjs` on main's deploy of 2309cb0: "read 0.005 s past the presented time, 1 wrong" | The read itself, not the page. |
| `frames.test.mjs` on 4cfaf90: two reads 5 ms apart 80 levels apart | The read itself. |
| `waves-video.test.mjs` (WB-21's case) | The read itself; the canvas was right. |
| `video.test.mjs` "paused, the canvas stays the same" | A frame the browser presents just after a pause, which the page draws, as it should, after the test's snapshot. |
| `test-clip-page.test.mjs`, a slider move while the test video plays (seen here under load) | A bound of no frame past 7 s plus the wall time between two readings of the clock, one frame too tight. |

**The read.** The tests rebuilt the frame on show by seeking a second `<video>` and drawing it after `seeked` until a
pixel was opaque. Measured here with the page's processor slowed through CDP: the first frame callback after a seek
was the wrong frame 4 times in 89 (slowed 8 times) and 6 in 89 (20 times), and the opaque-pixel read drew another frame
than the verified one once in 89 at 20 times. Worse, under the load of the whole suite two seeks near one time did not
present the same frame (a seek to 1.108 presented 1.093 where another had presented 1.103), and a playing video reports
times a seek never lands on (0.609 where every seek near it presented 0.585). So no offset (WB-21's 5 ms) and no check
can make a second video a reliable copy of the frame the page drew.

## The mend

- **The video tests compare with the very frame the page drew.** `notePresented` (the tests' init script) now also keeps
  the frame the page read from its own video for its newest draw (`Clip.grab` reads it with `getImageData` asking for
  sRGB on a canvas of its own), with the draw it was for; `drawnFrame(page)` gives it, and refuses if the canvas is from
  another draw. `waves-video.test.mjs` renders that frame at the frame's time and compares; `tracers-video.test.mjs`
  compares the canvas with it. No second video is involved.
- **A second video's read is verified.** `frameOf` and `presentedFrameOf` (still used for a clip's frame 0, and by
  `frame-seek.test.mjs`) draw only in the `requestVideoFrameCallback` whose `mediaTime` is the frame asked for, waiting
  through stale callbacks, seek elsewhere first so a frame already on show is presented again, and say every time they
  saw if none fits. `presentedFrameOf` takes the time the page's own video was sought to and seeks there first.
- `closestFrame` (the neighbour search) and its test `frames.test.mjs` are removed: nothing uses them.
- **Paused:** `video.test.mjs` asks that within 10 seconds of the pause there is a stretch of 600 ms with no draw and
  the canvas unchanged; a page that kept drawing while paused never gets one (checked by making it redraw every 200 ms
  while paused: the test fails).
- **The slider move while playing:** the frames are held to the frame the pause froze on, and the pace to the wall
  clock within three frames.

## Evidence

- `frame-seek.test.mjs` reads every frame a seek presents (88 or 89) at its own time with the pixels drawn when it was
  presented, unloaded and with the page's processor slowed 8 times (30 frames): 0 wrong in five runs, two of them in the
  whole suite.
- The whole page suite passed twice in a row here while another builder loaded the machine (900 of 900 each).
- Before the mend, on this machine under the whole suite's load, `frame-seek.test.mjs` failed in each of its first three
  forms (the reads above), and `video.test.mjs`'s paused test and the slider-move test each failed once.
