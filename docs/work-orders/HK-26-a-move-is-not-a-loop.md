# HK-26: a move by the visitor never counts as a loop of the course

> **Status 2026-12-09:** written by the main session at 00:10, from the failed deploy of main 47b8c58 (run 48188515714, job
> "test / browser (2)"). For a builder. Page only. One round. It gates the deploy: AU-23 and WB-57 are not live until it
> merges. A short report: `docs/reports/HK-26.md`.

## Why

`web/tests/video-loop.test.mjs`, "a chosen 8-second clip loops with no press", failed on the deploy's runner: the loops of
the course went 0, 1, 2, 3, **2, 3**, 0 where the test wants 0, 1, 2, 3, 0. The same code passed on the session branch's
run (48183468427). The test jumps each loop to 2 seconds before its end (`moveTo`), and a move stays in its loop (WB-38).

The main session's reading, from the code, not measured: `startJump` (`web/app.js`, near line 664) sets `state.lapLast`
to null. The watch callback calls `seeLap(clip.frameTime)` for every frame the browser presents (near line 2276), before
`draw` and `jumpHolds` are reached, so a frame presented between the move and its landing is counted too. If a busy
browser presents a frame from before the move (its time about 0.1 seconds, just after the wrap), that time becomes
`lapLast`; the move's own frame at 6 seconds is then more than half the clip after it, which `lapAt` reads as the video
going back a loop (`lap - 1`). Later the video wraps for real and the loop is counted again: 3, 2, 3. This would happen
to a visitor too: on a slow device a move of the position slider could send the course back a loop, and the picture's
intensity with it.

## What to build

1. **Find the cause.** Confirm or correct the reading above, and say which.
2. **Mend it in the page**, so that a move never changes the loop the course is in: no frame presented between a move and
   its landing counts toward a loop, and the first frame counted after the move is one of the move's own (for instance,
   `seeLap` skips frames while `state.jump` has not landed, or a frame far from the move's target is not counted). The
   sound's loop (`sound.lapAt`) follows the same count.
3. **A test that fails without the mend on any machine,** not by chance: a frame from before the move presented after
   the move and before it lands, as a busy browser can (for instance through the test video of `web/lib/test-clip.js`, or
   by holding the move's `seeked`), then the move's frame. The loop stays as it was. Put it in `video-loop.test.mjs`.
4. **The failing test passes unchanged.** No figure of it changes.
5. **Nothing else.** A real wrap of the video still counts a loop; a move back past the start of a loop by the visitor
   still stays in its loop, as WB-38 has it. Every test of `video-loop.test.mjs`, `come-down.test.mjs`,
   `come-up.test.mjs` and the files that test the position slider and the sound's loops passes: find them, run them, and
   give the list.
6. **Break:** the mend taken out; the new test fails. Say what failed.

## Bounds

`web/app.js` (`seeLap`, `lapAt`, `startJump`, `landJump`, `jumpHolds` and the watch callback, as little as the mend
needs), `web/tests/video-loop.test.mjs` (the new test and its helpers), a test hook in `web/lib/test-clip.js` if the
test needs one, the row of `docs/TESTS.md` for each touched test file, `web/README.md`'s lines on the course's loops if
they change, and the report. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the
touched test files and the quick Python tests before each commit, push to `hk-26`, and read the CI run on your head.
