# HK-24: the test of a video that flashes by itself, on a busy runner

> **Status 2026-12-08:** written by the main session; read by a reader (the cause found to be a note that shows and then flaps off on sparse draws, not one shown late; written in, with its measures under throttling); sent to HK-23's builder at 18:27, which would not take a second order on another session's word; a builder of its own started on `hk-24` at 18:50. Round 1 (181a737, CI passed) stopped on break (b), which the mended test no longer catches; round 2 below, written at 19:35. Round 2 built (7b9eea2, CI passed): break (b) fails again; the test through the flashing effect takes no extra loop, since the guard is meant to act there (round 2's "both" was wrong). Merged into the session branch at 20:17.
> **2026-12-08:** for a builder. Page tests only. A short report: `docs/reports/HK-24.md`.

**Branch:** `hk-24`, from the session branch's bbfe9f6.

## Why

The deploy of `main` db5f9ed (run 48121300952) failed on one test in `browser (1)`, so the published page did not
change. The test is `web/tests/guard-page.test.mjs`'s "a video that flashes by itself, with no effect acting: the page
says that the video itself flashes, and nothing is softened". It failed at line 384: the note `#video-flash-note`
was not shown.

- The same code passed the same test in the session branch's whole run on b00fc79 (run 48115615104). Nothing in the
  batch touches the guard or this test. So a busy runner is the likely cause; it is not proved.
- The shard took 1,986 seconds, a busy run.
- The test plays the clip and waits until a traced draw has `video` true (line 379), so the note had shown. It then
  waits 800 ms, pauses (400 ms more) and reads the note (line 384). The failure means the note showed and was hidden
  again within about 1.2 seconds.
- Nothing hides the note on pause or at the clip's end: the page's video loops (`web/app.js:2292`), and a pause's redraw
  is pushed at the same guard clock, so the window does not change (`web/lib/guard.js:136-137`).
- What hides it is the counter's window of the last second (`web/lib/flash.js:226`). The clip swings 4 times a second
  (2 cycles at 30 frames a second). `videoFlash` needs 2 flashes, that is 4 swings, inside one second of drawn frames.
  When the page draws few frames, the swings are found late and unevenly, and 4 no longer fit in one second. The flag
  then flaps.
- A reader measured this with the processor throttled (a probe outside the repository):

  | throttle | draws in 7 s | `video` |
  |---|---|---|
  | none | 213 | true from 0.97 s, never off |
  | 6 times | 181 | true from 0.94 s, never off |
  | 15 times | 67 | true at 0.92 s, false at 1.33 s, true from 1.46 s |
  | 30 times | 37 | true at 1.35 s, false at 2.01 s, true at 2.74 s, false at 8.35 s |
  | 60 times | 20 | never true in 12 s |

  The test as it is fails at 15 to 30 times. The page's claim is that it says so while it counts the video flashing,
  which a flag that flaps on a page drawing 5 to 9 frames a second still meets.

## What to build

1. **The observation and the pause in one step in the page.**
   - Add a `MutationObserver` on the picture's `data-draws` after `traceDraws`'s own, as the file does at lines 285-298.
   - At the first traced draw with `video` true, in that same task, it reads `#video-flash-note`'s words and whether
     it is shown, whether `#guard-note` is hidden, and `#picture`'s `data-damp`. Then it clicks `#play` to pause.
   - The test asserts on those saved values.
   - Over the whole trace up to the pause, nothing is softened: every draw has `damp` 1 and no note of the guard's own.
2. **The bound.**
   - The wait for the first `video` true is bounded by 3 loops of the clip (about 9 seconds), counted in wall time from
     Play against `window.__videos[0].duration`, as `playUntilSoftened` (line 136) does.
   - Past the bound the test fails. Its message gives the draws counted and the counter's figures, which needs
     `traceFigures(page)` (`web/tests/guardtools.mjs:170`) called before Play.
   - A runner drawing under about 5 frames a second cannot count 4 swings in a second, and that is a fail worth seeing.
3. **The neighbouring test** "a video that flashes by itself through the flashing effect" reads `#video-flash-note`
   after a pause (line 404). It has the same race. Mend it the same way.
4. **The other fixed waits.** The file has fixed `waitForTimeout` calls at lines 109, 185, 205, 269, 299, 363, 380, 420
   and 461. The report gives a line on each: whether it depends on the counter's window. Mend only lines 380 and 404.
5. No change to the page.

## Checks

1. **The breaks.** Take each back after, and paste each failing line.
   - (a) `videoFlash` held false in `guard.js`: the mended test fails at its bound.
   - (b) `decide` made to act on every frame (`const above = true;`): the mended test fails on its `damp`. With no
     effect, `output` equals `input`, so `decide` never acts unless broken.
2. **Throttled and at rest.**
   - Both mended tests pass three times at rest.
   - They also pass three times with the page's processor throttled 15 times and 30 times, by the Chrome DevTools
     Protocol (`Emulation.setCPUThrottlingRate`) on the test's page. The old test fails under the same throttle; show it.
   - Say what 60 times does.
3. **The suites and CI.**
   - The quick Python tests pass.
   - Push to `hk-24` and read your CI run on the pushed head, its conclusion and its head SHA. Never run a failed job
     again.
   - `docs/TESTS.md`'s row for the file (row 101, one long line for three files) gets a sentence on what changed.

## Bounds

`web/tests/guard-page.test.mjs`, `docs/TESTS.md` and the report `docs/reports/HK-24.md`. A throttle helper may go into
`web/tests/guardtools.mjs` if both tests use it. Nothing else.

## Round 2 (19:35): the main session's answer to round 1

Round 1 (181a737, CI run 48137576947 passed) mends the race and holds under 15 and 30 times throttling, but break (b)
no longer fails: the guard acts on the draw that first sets `videoFlash`, and `damp` moves only from the next frame, so
a pause on that draw always reads `damp` 1. A test that cannot see the guard soften is not a guard test, so the catch
comes back, by the builder's first choice, made robust:

1. **One more loop after the paused read.** After the read and the pause, click `#play` again and trace the draws until
   the clip's own time has run one whole loop from where it was paused (counted by `currentTime` across the wrap, not
   by wall time), with the same wall-time bound as the first wait (3 loops of the clip). Every draw in that stretch has
   `damp` 1 and no note of the guard's own, and the stretch holds at least 3 traced draws. Past the bound, or with
   fewer draws, the test fails and gives the draws counted and `traceFigures`, as the first wait does.
2. **Both mended tests** take it.
3. **Checks again:** break (a) fails at a bound, break (b) fails on `damp` in the new stretch (paste the line); both
   tests pass three times at rest and three times at 15 and 30 times throttling; say what 60 times does. Then the
   report `docs/reports/HK-24.md` and the `docs/TESTS.md` sentence, as the order asks. Push to `hk-24` and read the CI
   run on your head.

