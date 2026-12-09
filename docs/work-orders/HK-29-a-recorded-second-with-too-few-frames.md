# HK-29: the recorder check counts frames drawn, not a second of a busy runner

> **Status 2026-12-09:** written by the main session at 01:22, from FX-72's run 48198267673 (job 147946342467, "test /
> browser (3)"); read by `sn-reader`, which reproduced the fault at a throttle of 30 and measured both ways of mending
> it, and rewritten at 01:25 from its figures. For a builder. Page tests only. One round. A short report:
> `docs/reports/HK-29.md`. Builder started at 01:26 from 51f3d69, on `hk-29`. Round 1 built (48ad33a), CI passed (run 48205941966), merged into the session branch at 02:31 (e8106f8); round 2
> written at 02:31: the phone test's scroll to the end; round 3 written at 02:32: an answer with no hold measured as held. Rounds 2 and 3 merged into the session branch at 03:13 (CI 48214906246 passed on 04359db).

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

## Round 2 (02:31): the phone test's scroll to the end

Merge the session branch first (e8106f8 holds round 1). Same bounds: test files only, no page code, no CI change.

`web/tests/test-clip-phone.test.mjs`, "at 390 by 844 with the test video loaded: ..." (the loop at line 46), failed on
fx-72's run 48203809297 (job 147963663303, "browser (1)", three shards) with `scrolled to the end (1560 of 1684)` at line 74.
The test scrolls to the end with `window.scrollTo` (line 63), waits a fixed 200 ms, and then measures (`measure`, line 29) in
a later `page.evaluate`, while the test video plays. The page was 124 pixels taller when it was measured than when it was
scrolled. `web/tests/phone.test.mjs` scrolls and measures the same way (lines 185 to 188, and 196 to 198).

1. **Reproduce.** Find what grows the page while the test video plays at 390 by 844, if you can: name the element. Then make
   the failure happen: with `throttle(page)` and `SENSORIUM_CPU_THROTTLE`, or, if no throttle reproduces it, with an init
   script made for the check that adds 124 pixels to the page's end a moment after a scroll (say so if you use it).
2. **Mend the tests.** The scroll to the end and the measure happen in the same `page.evaluate`, so that the page cannot
   change between them. Keep the wait before it if the page needs it to settle. Do the same in `phone.test.mjs` at both
   places. Every assertion stays as it is.
3. **The check that fails without the mend.** Under step 1's setting, the old test fails at least once in three runs and the
   mended one passes three out of three; then both files whole, with no throttle, once each. Give the counts.
4. Add a section "Round 2" to `docs/reports/HK-29.md` with the above.

## Round 3 (02:32): an answer with no hold measured as held

After round 2, in the same way: merge the session branch first, test files only.

`web/tests/sound-page.test.mjs`, "on a quick device nothing changes: with no hold, a change while the 30-second clip plays
asks at LEAD within 0.03 seconds, ..." (WB-56, `location` line 61), failed on fx-74's run 48207877401 (job 147976510154,
"browser (2)") with `an answer was held 0.00010000000009313225 seconds with no hold`, at line 426:
`assert.ok(s.held === 0, ...)`. With no hold the wrapper (`slowSwitches`, lines 280 to 297) calls `give()` at once, but
`held` is measured as `performance.now()` in `give` less `came`, read just before it; the page's clock steps by 0.1 ms, so a
step that falls between the two reads makes `held` 0.0001 with no hold. The test asks whether an answer was held, and the
measured time is not that.

1. **Mend the test.** The wrapper records whether it held the answer (for example `ask.holding = hold > 0`, set where the
   hold is worked out), and line 426 asserts that no answer was held by that record. `held` and `took` are still measured
   and kept, and every other assertion stays as it is.
2. **The check that fails without the mend.** Make the step happen: for this check only, an init script that makes
   `performance.now()` step by 0.1 ms on each call (say so in the report). The old test fails under it, and the mended one
   passes, three runs each. Then the file whole, with no such script, once.
3. Add a section "Round 3" to `docs/reports/HK-29.md`.
