# HK-26: a move by the visitor never counts as a loop of the course

> **Status 2026-12-09:** written by the main session at 00:10, from the failed deploy of main 47b8c58 (run 48188515714, job
> "test / browser (2)"); read by `sn-reader`, which confirmed the cause from the code, and revised at 00:12 (a mend by
> the move's target, a test hook that can make a stale frame, the test files named). For a builder. Page only. One round. It gates the deploy: AU-23 and WB-57 are not live until it
> merges. A short report: `docs/reports/HK-26.md`. Built on `hk-26` (ebde633), CI passed (run 48195653419), merged into
> the session branch at 00:55 (891f128).

## Why

`web/tests/video-loop.test.mjs`, "a chosen 8-second clip loops with no press", failed on the deploy's runner: the loops of
the course went 0, 1, 2, 3, **2, 3**, 0 where the test wants 0, 1, 2, 3, 0. The same code passed on the session branch's
run (48183468427). The test jumps each loop to 2 seconds before its end (`moveTo`), and a move stays in its loop (WB-38).

The cause, read from the code by the main session and confirmed by the order's reader (not measured): `startJump` (`web/app.js`, near line 664) sets `state.lapLast`
to null. The watch callback calls `seeLap(clip.frameTime)` for every frame the browser presents (near line 2276), before
`draw` and `jumpHolds` are reached, so a frame presented between the move and its landing is counted too. If a busy
browser presents a frame from before the move (its time about 0.1 seconds, just after the wrap), that time becomes
`lapLast`; the move's own frame at 6 seconds is then more than half the clip after it, which `lapAt` reads as the video
going back a loop (`lap - 1`). Later the video wraps for real and the loop is counted again: 3, 2, 3. This would happen
to a visitor too: on a slow device a move of the position slider, or of the skip buttons (`skip`, near line 2310, which
calls `startJump` then `seek`), could send the course back a loop, and the picture's intensity and the sound's loop
(`sound.lapAt`) with it. `frameTime` is the presented frame's `mediaTime` (`web/lib/video.js`, `Clip.watch`), so a
`requestVideoFrameCallback` for a frame presented just before the move can run after `startJump`.

## What to build

1. **Mend it by the move's target.** `startJump` takes the time moved to (its callers, the position slider's `input`
   handler near line 2624 and `skip`, know it) and keeps it (`state.jump.target`, or beside `lapLast`). While
   `lapLast` is null after a move, `seeLap` counts a frame only if its time is within half the clip of the target, and
   otherwise leaves `lapLast` and the loop alone. The move's own frame is counted whether it comes before or after
   `seeked`. Do **not** skip every frame until the move lands: the move's own frame can be presented before `seeked`
   (that is what `jump.held` is for), and skipping it can miss a real wrap that follows a move near the clip's end.
2. **The edge that is left.** If the video wraps before any frame near the target has been counted, that wrap is not
   counted. Accept it as a written limit (in the comment and in `web/README.md` where the course's loops are described),
   unless a simple rule closes it; say which.
3. **A test that fails without the mend on any machine,** in `video-loop.test.mjs`, on a chosen clip (`encodedClip`,
   so `Clip` of `lib/video.js`; the test video of `lib/test-clip.js` cannot make a stale frame and is not to be changed
   for it). The hook: `openAndWait`'s `{ init }` (`support.mjs`) with an init script that wraps
   `HTMLVideoElement.prototype.requestVideoFrameCallback` and keeps the page's callback (`window.__rvfc`), swallowing the
   page's re-registration during a call the test makes itself (a flag), so that no second chain starts. In one
   `page.evaluate`: move the position slider to 6 seconds as `moveTo` does, then, in the same task, call the kept
   callback with `{ mediaTime: 0.1 }` (a frame from before the move), then with `{ mediaTime: 6.0 }` or let the real
   frame come. The loop (`courseState().lap`) is what it was before the move. Start at loop 0 on a paused clip, so that no
   walk through the loops is needed. Without the mend it reads 3 (loop 0 minus one, of 4).
4. **The failing test passes,** unchanged; it fails only on a busy runner, so it is not a check of the mend. Step 3's
   test is.
5. **Nothing else.** A real wrap still counts a loop; a move back past the start of a loop stays in its loop (WB-38).
   Run and give the result of: `video-loop.test.mjs`, `come-up.test.mjs` (its checks that `state.lap` stays through
   `seekFrame`, near lines 285, 298 and 308), `come-down.test.mjs` (near lines 208 and 233), `sound-page.test.mjs`,
   `test-clip-page.test.mjs`, `video.test.mjs`, `draw-size.test.mjs` and `guard-clip.test.mjs`. Several use the test
   video, whose `seeked` comes after a `setTimeout(0)`: the mend must not depend on `landed`.
6. **Break:** the mend taken out; step 3's test fails. Say what it read.

## Bounds

`web/app.js` (`seeLap`, `lapAt`, `startJump` and its two callers, as little as the mend needs),
`web/tests/video-loop.test.mjs` (the new test, its init script and helpers), the row of `docs/TESTS.md` for each touched test file, `web/README.md`'s lines on the course's loops if
they change, and the report. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the
touched test files and the quick Python tests before each commit, push to `hk-26`, and read the CI run on your head.
