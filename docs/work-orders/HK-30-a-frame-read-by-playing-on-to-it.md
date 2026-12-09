# HK-30: a frame the seeks cannot reach is read by playing on to it

> **Status 2026-12-09:** written by the main session at 03:15, from three failures of the same stall (below); read by
> `sn-reader`, which played the test clip in a second video at 0.25 and 0.1 and tried the break, and rewritten at 03:19
> from its findings (frame 0, the time limits, step 1, the stall flag). For a builder. Page tests only. One round. A short
> report: `docs/reports/HK-30.md`. Builder started at 03:19 from 954a66a, on `hk-30`. Built (506d922, CI 48224452787 passed; report `docs/reports/HK-30.md`) and merged into the session branch at 04:15.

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

1. **Try to reproduce, briefly.** `frame-seek.test.mjs` does not call `throttle`, so `SENSORIUM_CPU_THROTTLE` alone does
   nothing to it: add `await throttle(session.page)` (from `./guardtools.mjs`) in a local copy for these runs and do not
   commit it, or use a scratch script outside the repository. Run at throttles 8 and 20, with the machine's cores kept
   busy, for no more than about 15 minutes. HK-04 made about 350 reads at throttles 1, 8 and 20 with busy loops and saw
   no stall (`docs/reports/HK-04.md`), so no stall is the likely outcome and an accepted one: give what was run and what
   it gave.
2. **The read plays on when the seeks give nothing.** In `readFrame`, after the three seeking videos have presented
   nothing that fits, a fourth way, in a new `<video>` (muted, as the others are):
   - Seek it to a point before the frame: 0.25 seconds before the target, or 0 when the target is under 0.25. **If that
     seek's own presentation fits, take it there** (draw it in that callback, as the seeks do). This is how frame 0 is
     read: the seek to 0 presents frame 0, and play then presents 0.04 first (the reader's runs).
   - Otherwise play it with `playbackRate` 0.25, watching each `requestVideoFrameCallback`. At the first presentation that
     fits, pause the video in that callback and draw the frame there with the same `draw` the seeks use (the loop that
     draws until a pixel is opaque). The reader measured that a pause and a draw in the callback gives the scan's pixels
     (21 of 21 frames at 0.25, 4 of 4 at 0.1).
   - A presentation past the target with none fitting (a frame not presented in play) is a miss: try once more from the
     same point at `playbackRate` 0.1, then give up. Each try's time limit is (the lead + 0.1) / the rate + 3 seconds
     (about 4.4 s at 0.25 and 6.5 s at 0.1); a play at 0.1 takes 2.5 s of wall time for 0.25 s of the clip, and a limit
     of 1.8 s missed a middle frame in the reader's runs.
   - The play-on is exact for a `presentedFrameOf` read. For a `frameOf` read (`want.seconds`), whose `fits` is a window
     of up to 0.1 s, play would stop at the window's first frame and not at the frame on show, so a `frameOf` read takes
     only the seek's own presentation (above; for `frameOf(page, clip, 0)`, used by `video.test.mjs`, that is frame 0)
     and does not play. Say so in the comment.
   - Nothing is loosened: the frame is taken only from a presentation that fits. When the play-on reads it, return it
     with `retried: seen` as the later seeking videos do, so that one line prints (`# videotools: ... played on to it
     ...`, with the seen list). When it does not, the error says that three seeking videos and the play-on presented no
     such frame, with the seen list.
3. **A way for the tests to stall it.** `window.__stallVideoReads` stalls the seeking videos as now, counted down once a
   video. A second flag, `window.__stallPlayReads`, stalls the play-on: it is counted down once **a play-on call**, and a
   stalled call stalls both its tries (0.25 and 0.1) and its seek's own presentation, presenting nothing that fits. A
   flag `window.__readByPlay`, set by a test, makes the read go straight to the play-on, for the test of its pixels.
4. **The tests, in `frame-seek.test.mjs`.**
   - The stall test (lines 118 to 132) changes: with one or two seeking videos stalled the read is as now (line 126's
     `'retried' in got` stays false for the first); with three stalled, the play-on reads the frame, with its
     `mediaTime` and the scan's pixels for it (`hash(...)` as the test does), and `__stallVideoReads` is 0 after; with
     three stalled and `__stallPlayReads` 1, it fails in words that match the new error.
   - A new test: with `__readByPlay` set, every frame the scan presented in the clip's first 0.4 seconds (frame 0 among
     them, read from the seek's own presentation), and 10 frames from its middle, are read by the play-on at their own
     times with the pixels the scan drew for them (`wrong` and `drawnUnlike` both 0, as `readAll` counts them). The first
     frames are where two of the three stalls were. Expect about 18 seconds for it.
   - The break: in the play-on, at the default rate of 0.25, draw a frame 200 ms after its callback without pausing. The
     reader measured that all 21 frames read then were unlike the scan's, so the new test must fail on pixels. Restore it.
     (At 0.1, 200 ms is under a frame, so the break is tried at 0.25.)
5. **Nothing else.** No page code. The other files that read frames (`save-video`, `version`, `video`) gain the play-on
   through `readFrame` and are not changed. `docs/TESTS.md`'s row for `frame-seek.test.mjs` (line 122) is rewritten to say
   what the stall test now holds; its text today is already stale ("with two it fails in words"), so correct that too. The
   comment above the three videos in `readFrame` says why the play-on is there, with the run of 2026-12-08.

## Done when

- The report gives step 1's runs, the new test's counts, the break and what failed, and the file's time before and after
  (the file alone, once each).
- `frame-seek.test.mjs`, `video.test.mjs`, `version.test.mjs` and `save-video.test.mjs` pass whole, once each.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's files,
  with its job and line.
