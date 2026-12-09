# HK-30: a frame the seeks cannot reach is read by playing on to it

> **Status 2026-12-09:** written by the main session at 03:15, from three failures of the same stall (below). For a
> builder. Page tests only. One round. A short report: `docs/reports/HK-30.md`.

## Why

The tests read one frame of a recorded clip with a second `<video>` (`readFrame` in `web/tests/videotools.mjs`, lines 151
to 241, behind `frameOf` and `presentedFrameOf`). A read seeks the video to the frame and takes it only in the
`requestVideoFrameCallback` whose `mediaTime` is the frame asked for. Three times now, every seek of every reading video
has presented an earlier frame and never the one asked for, on a crowded runner, in a test that has nothing to do with the
change on its branch:

| Run | Test | What the seeks presented |
| --- | --- | --- |
| 47141295596 (deploy, 2026-12-03) | `frame-seek.test.mjs`, both read tests | 0, 0.392 or 1.19 s, as if a key frame, for five tries |
| 47250496864 (2026-12-04) | `frame-seek.test.mjs` | only frame 0, for ten seeks near 0.066 s, in two videos |
| 48192130780 (job 147922515139, 2026-12-08) | `frame-seek.test.mjs`, "every frame a seek presents is read as the frame of its own time" | only frame 0, for fifteen seeks near 0.028 s, in three videos; each seek away to 1.028 presented 1.003 |

After the first, the read tried a second new video (WB-23's tail); after the second, a third, after a pause (HK-04,
`docs/reports/HK-04.md`). The third run failed with all three. HK-04's report named the next step: read the frame by
playing on to it from before it, not by seeking to it. HK-28's report (`docs/reports/HK-28.md`, "Step 4") read the third
failure. A failed job is not run again for a pass (`docs/PIPELINE.md`): the reader is mended.

## Steps

1. **Try to reproduce, briefly.** Run `frame-seek.test.mjs` alone a few times with `SENSORIUM_CPU_THROTTLE` (read by
   `throttle(page)` in `web/tests/guardtools.mjs`) at 8 and 20, and with the machine's cores kept busy. Stop after about
   20 minutes whether or not it stalls, and give what was run and what it gave. A stall is not needed for the rest.
2. **The read plays on when the seeks give nothing.** In `readFrame`, after the three seeking videos have presented
   nothing that fits, a fourth way, in a new `<video>` (muted, as the others are):
   - Seek it to a point before the frame (0.25 seconds before the target, or 0 when the target is under 0.25), taking the
     first presentation of any time, as the seek away does now.
   - Play it with `playbackRate` 0.25, watching each `requestVideoFrameCallback`. At the first presentation whose
     `mediaTime` fits (the same `fits` as the seeks), pause the video in that callback and draw the frame with the same
     `draw` the seeks use (the loop that draws until a pixel is opaque).
   - A presentation past the target with none fitting (a frame not presented in play) is a miss: try once more from the
     same point at `playbackRate` 0.1, then give up. Give each try a time limit that a 1.5-second play at that rate fits
     in, with room.
   - Nothing is loosened: the frame is taken only from a presentation of the frame asked for. When the play-on reads it,
     print one line as the retried seeks do now (`# videotools: ... played on to it ...`, with the seen list). When it
     does not, the error says that three seeking videos and the play-on presented no such frame, with the seen list.
3. **A way for the tests to stall it.** `window.__stallVideoReads` stalls the seeking videos as now. A second flag,
   `window.__stallPlayReads`, stalls the play-on the same way (it presents nothing that fits; count it down as the first
   is). A flag `window.__readByPlay`, set by a test, makes the read go straight to the play-on, for the test of its pixels.
4. **The tests, in `frame-seek.test.mjs`.**
   - The stall test (lines 118 to 132) changes: with one or two seeking videos stalled the read is as now; with three
     stalled, the play-on reads the frame, with its `mediaTime` and the scan's pixels for it (`hash(...)` as the test
     does); with three stalled and the play-on stalled too, it fails in words that match the new error.
   - A new test: with `__readByPlay` set, every frame the scan presented in the clip's first 0.4 seconds, and 10 frames
     from its middle, is read by the play-on at its own time with the pixels the scan drew for it (`wrong` and
     `drawnUnlike` both 0, as `readAll` counts them). The first frames are where two of the three stalls were.
   - The break: in the play-on, draw a frame after the callback without pausing (for example after a `setTimeout` of
     200 ms while it plays). The new test must fail on pixels. Restore it. Run with `PYTHONDONTWRITEBYTECODE=1` set.
5. **Nothing else.** No page code. The other files that read frames (`save-video`, `version`, `video`) gain the play-on
   through `readFrame` and are not changed. `docs/TESTS.md`'s row for `frame-seek.test.mjs` (line 122) says what the
   read does when the seeks give nothing. The comment above the three videos in `readFrame` says why the play-on is
   there, with the run of 2026-12-08.

## Done when

- The report gives step 1's runs, the new test's counts, the break and what failed, and the file's time before and after
  (the file alone, once each).
- `frame-seek.test.mjs`, `video.test.mjs`, `version.test.mjs` and `save-video.test.mjs` pass whole, once each.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's files,
  with its job and line.
