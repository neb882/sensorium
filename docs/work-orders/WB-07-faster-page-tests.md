# WB-07: faster page tests

> **Status 2026-12-02:** written, not started. It is sent once WB-04 and WB-05 are merged into `lane-page`: it
> changes the test helpers they use.

**Branch:** `wb-07-faster-page-tests`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page's tests can run in much less time without any test holding less. `npm test` took 130 seconds
for 202 tests in WB-03 (`docs/reports/WB-03.md`), and WB-04 and WB-05 add more. WB-03's reviewer put most of it
down to starting Python once for every reference render and every PNG read (`web/tests/support.mjs`, `uv`,
`readPng`). Measured by the lane's orchestrating session on 2026-12-02, on the shared four-core machine with two
builders running: one `uv run sensorium render` of a 256 by 192 picture took 0.18 seconds, one `uv run
web/tests/png_to_raw.py` 0.12 seconds. That is not yet a measurement of the suite. Step 1 is.

## Files

May touch: `web/tests/support.mjs`, `web/tests/pagetools.mjs`, `web/tests/effecttools.mjs`, the other helper
files in `web/tests/` (`.mjs` and `.py`), a new Python helper in `web/tests/`, `package.json` (the `test` script
only), `web/README.md` (its "Tests" section), `CLAUDE.md` (the commands block and the table of what the tests
prove, only where timings or files are named), `docs/reports/WB-07.md`.

May not touch: anything under `web/` outside `web/tests/` and `web/README.md`, the `*.test.mjs` files except to
change which helper they import or how they call it, anything under `sensorium/`, `tests/`, `tools/`,
`.github/`, `docs/PROGRESS.json`. If a test's assertions would have to change, stop and report.

## Do

1. **Measure first.** Run `npm test` once as it is and write down: the whole time; each file's time (node's test
   runner prints `duration_ms` per file); how many times Python is started and the seconds spent in those
   starts, counted by wrapping `uv` in `support.mjs` for the run (not committed). If the Python starts are under a
   third of the whole time, stop and report the numbers: the order's premise is wrong, and the report says where
   the time goes instead.
2. **One Python process.** A helper in `web/tests/` that starts one Python process for a test file (or one for the
   whole run, if node's runner allows it cleanly) and answers requests over its standard input and output: render a
   picture or a folder of frames through a profile (the same arguments as `sensorium render`), make a test picture
   (`sensorium synth`), read a PNG to raw RGB, and the small helpers the tests already have (`noise_seed.py`,
   `values.py`, `tiny_png.py`, `edge_picture.py`, and any added since). It calls the same library functions that
   the command line calls, in the same way, so a reference is the same pixels as `uv run sensorium render` gives.
   A request that fails gives back the Python's message, and the test fails with it. The process ends when the
   test file ends, also when a test fails.
3. Keep one test, in a file of its own, that runs `uv run sensorium render` as a separate command for one picture
   and one clip and checks that the helper's reference is the same bytes: the helper must not drift from the
   command line.
4. Nothing else changes: the same tests, with the same names, the same pictures and the same bounds.

## Measure

The same numbers as step 1, after the change: the whole time, each file's time, and the Python starts. Run each
of before and after once more and give both runs.

## Done when

- `npm test` passes here and in CI's `browser` job, with the same number of tests as before plus the one of step 3,
  and every test name that was there before still there (compare the two runs' lists of names).
- The whole time is at most two thirds of what step 1 measured, on the same machine. If it is not, report the
  numbers and stop.
- Break checks: the helper given the wrong intensity, the wrong profile, or a frame rate dropped must each make
  tests fail; the step-3 test must fail when the helper rounds differently from the command line (for instance a
  render through `np.floor` in place of `np.rint`, in the helper only). The report lists each break and what
  caught it.
- `uv run pytest` still passes.

## Report

`docs/reports/WB-07.md`, on the order's branch: the timings before and after (whole, per file, Python starts),
the list of tests before and after, the breaks and what caught them, the CI run's result and head commit for
both jobs. Verified and not verified are kept apart.
