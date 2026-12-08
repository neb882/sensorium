# HK-24: the test of a video that flashes by itself, on a busy runner

> **Status 2026-12-08:** written by the main session.
> **2026-12-08:** for a builder, as a second item of HK-23's. Page tests only. A short report: `docs/reports/HK-24.md`.

**Branch:** `hk-23`, after merging `origin/ccr-3336c323-o8d9o0` into it.

## Why

The deploy of `main` db5f9ed (run 48121300952) failed on one test in `browser (1)`, so the published page did not
change. The test is `web/tests/guard-page.test.mjs`'s "a video that flashes by itself, with no effect acting: the page
says that the video itself flashes, and nothing is softened". It failed at line 384: the note `#video-flash-note`
was not shown.

- The same code passed the same test in the session branch's whole run on b00fc79 (run 48115615104). Nothing in the
  batch touches the guard or this test. So a busy runner is the likely cause; it is not proved.
- The shard took 1,986 seconds, a busy run.
- The test plays the clip, waits for the first drawn frame and then 800 ms, pauses, and expects the note.
- The note shows while `guard.videoFlash` is true (`web/app.js:644`). `videoFlash` is set at each drawn frame from the
  counter's window of the last second, counted over the frames the page drew (`web/lib/guard.js:137`).
- A runner that draws few frames in those 800 ms counts fewer swings, and the note need not show yet. The page's claim is
  that it says so once it has counted the flashing. It is not that it says so within 800 ms.

## What to build

1. **The test waits for what it claims.**
   - It plays until the note shows, with a bound in the video's own time: the clip's end, 3 seconds.
   - Over the whole play it holds that nothing is softened: every traced draw has `damp` 1 and no note of the guard's
     own.
   - It reads the note's words as now, and the guard's note stays hidden.
   - If the clip ends with no note, the test fails, and its message gives the frames drawn and the counter's figures.
2. Look at the file's other tests that wait a fixed time on the video's clock. Mend only this one, and list the others
   in the report with a line on each.
3. No change to the page.

## Checks

1. **The breaks.** Take each back after, and paste each failing line.
   - (a) `videoFlash` held false in `guard.js`: the mended test fails.
   - (b) The guard's `damp` forced under 1 on every draw: the mended test fails.
2. **Busy and at rest.** `guard-page.test.mjs` passes three times at rest. It also passes three times with three busy
   loops on the machine, as HK-23's runs did, or with the page's drawing slowed another way; say which.
3. **The suites and CI.**
   - The quick Python tests pass.
   - Push to `hk-23` and read your CI run on the pushed head, its conclusion and its head SHA. Never run a failed job
     again.
   - `docs/TESTS.md`'s row for the file says what changed.

## Bounds

`web/tests/guard-page.test.mjs`, `docs/TESTS.md` and the report. Nothing else.
