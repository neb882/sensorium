# HK-29: the recorder check counts frames drawn, not a second of a busy runner

> **Status 2026-12-09:** written by the main session at 01:22, from FX-72's run 48198267673 (job 147946342467, "test /
> browser (3)"); read by `sn-reader`, which reproduced the fault at a throttle of 30 and measured both ways of mending
> it, and rewritten at 01:25 from its figures. For a builder. Page tests only. One round. A short report:
> `docs/reports/HK-29.md`. Builder started at 01:26 from 51f3d69, on `hk-29`.

## Why

`web/tests/save-decoded.test.mjs`, check 8 ("what the test browser's VideoDecoder takes, printed; and a file this
browser's MediaRecorder writes read as ffprobe reads it", the `pageTest` of lines 339 to 393), failed on a crowded runner
with `3 frames` at line 386, `assert.ok(track.frames.length >= 5, ...)`. The run was FX-72's, whose change reads no video
and no save. Every later assertion of the check was never reached.

The check records a 160 by 120 canvas with `canvas.captureStream(24)` (line 356) and a VP8 `MediaRecorder` for one second
of `performance.now()`, drawing on `requestAnimationFrame`. How many frames the file holds then depends on how often the
page draws in that second. The `>= 5` is there only so that the comparison with ffprobe that follows covers more than one
or two frames. A failed job is not run again for a pass (`docs/PIPELINE.md`, line 43): the test is mended.

The reader measured the recording on the test's own page under `throttle(page)` (`web/tests/guardtools.mjs`, HK-24), on
4 cores. The throttle slows the draws only on the app's page that `pageTest` opens, not on `about:blank`, and busy shell
loops did not reproduce the fault:

| Way | Throttle | Draws | Frames in the file |
| --- | --- | --- | --- |
| `captureStream(24)`, 1 second (as now) | 1 | 60 | 24 |
| the same | 15 | 19 | 8 |
| the same | 30 | 9 and 12 | 3 and 4 (the CI failure) |
| the same | 60 | 9 | 4 |
| `captureStream(24)`, 1 second and at least 12 draws | 30 | 12, three runs | 6, 5 and 6 |
| `captureStream(0)` and `track.requestFrame()` after each draw | 30 | 10, 11 and 10 | 7, 8 and 7 |
| the same | 60 | 7 | 4 |

Under throttle, `captureStream(24)` keeps about a third of the draws as frames, and `requestFrame` about 70 to 80
percent. Neither makes the count exact.

## Steps

1. **Reproduce.** Import `throttle` from `./guardtools.mjs` (the file does not import it now) and call
   `await throttle(page)` at the start of check 8's body. Run the check alone (`--test-name-pattern="check 8"`) with
   `SENSORIUM_CPU_THROTTLE` at 15, 30 and 60, three runs at each, and give a table of the draws and of the frames the
   file held (the check's own `# a MediaRecorder's file:` line; print the draws too). Expect the count under 5 at 30.
2. **Mend the test, not the page.** The recording ends on draws, not on a fixed second: it goes on until at least one
   second has gone and at least 24 draws have been made, with a cap of 20 seconds that fails the check with the draws and
   frames it reached. Use `captureStream(0)` with `track.requestFrame()` after each draw if step 1's runs show it gives
   more frames a draw than `captureStream(24)` on this page, as the reader measured; else keep `captureStream(24)`. Say
   which and why. The bound of `>= 5` stays. Every other assertion of the check stays as it is.
3. **The check that fails without the mend.** At a throttle of 30: the old check fails at least once in three runs (or,
   if it never fails, gives its fewest frames), and the mended check passes three runs out of three with at least 8 frames
   in each, the counts in the report. Then the file whole, with no throttle, twice.
4. **Nothing else.** No page code, no other test file, no change to CI. `docs/TESTS.md`'s row for the file (line 109)
   names no second and stays as it is.

## Done when

- The report has the step 1 table, the choice and its reason, and the step 3 counts.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's file, with
  its job and line.
