# HK-29: the recorder check counts frames drawn, not a second of a busy runner

> **Status 2026-12-09:** written by the main session at 01:22, from FX-72's run 48198267673 (job 147946342467, "test /
> browser (3)"), for its reader. For a builder. Page tests only. One round. A short report: `docs/reports/HK-29.md`.

## Why

`web/tests/save-decoded.test.mjs`, check 8 ("what the test browser's VideoDecoder takes, printed; and a file this
browser's MediaRecorder writes read as ffprobe reads it", lines 350 to 392 at e52675c), failed on a crowded runner with
`3 frames` at line 386, `assert.ok(track.frames.length >= 5, ...)`. The run was FX-72's, whose change reads no video and
no save. Every other assertion of the check was never reached.

The check records a 160 by 120 canvas with `canvas.captureStream(24)` and a VP8 `MediaRecorder` for one second of
`performance.now()`, drawing on `requestAnimationFrame`. How many frames the file holds then depends on how often a busy
runner's page draws and encodes in that second. The `>= 5` is only there so that the comparison with ffprobe that follows
covers more than one or two frames. A flake is mended, never re-run (`docs/PIPELINE.md`).

## Steps

1. **Reproduce.** Add `await throttle(page)` (`web/tests/guardtools.mjs`, HK-24) at the start of check 8's body. Run the
   file alone with `SENSORIUM_CPU_THROTTLE` at 4, 8, 15 and 30, three runs at each, and give a table of the frames the
   file held (the check's own `# a MediaRecorder's file:` line). Say at which rate the count falls under 5. If no rate
   brings it under 5, say so, give the table, and go on to step 2 anyway with the rate that gave the fewest frames.
2. **Mend the test, not the page.** The recording ends on frames drawn, not on a fixed second: for example, draw until at
   least 12 draws have been made and at least one second has gone, with a cap (say 10 seconds) that fails the check with
   the count it reached. `captureStream(0)` with `track.requestFrame()` after each draw is another way, if the step 1
   table shows the encoder keeps every requested frame under throttle. Choose from the table and say why. The bound of
   `>= 5` stays. Every other assertion of the check stays as it is.
3. **The check that fails without the mend.** At the rate of step 1 that gave the fewest frames, the old check fails (or
   gives its fewest frames, if it never failed) and the mended check passes, three runs each, with the counts in the
   report. Then the file whole, with no throttle, twice.
4. **Nothing else.** No page code, no other test file, no change to CI. `docs/TESTS.md`'s row for the file, if it names
   check 8's second, is mended to match.

## Done when

- The report has the step 1 table, the choice and its reason, and the step 3 counts.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's file, with
  its job and line.
