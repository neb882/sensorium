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

1. **Measure first.** Run `npm test` once as it is and write down: the whole wall time; each file's
   `duration_ms`; and, for each file, how many Python processes it started and the seconds spent inside them,
   counted by wrapping `uv` in `support.mjs` for the run (not committed). `uv()` starts two processes a call today
   (`uvCommand` runs `uv --version` first): count both. If, file by file, the seconds inside Python are under a
   third of that file's `duration_ms` for the files that hold most of the time, stop and report the numbers: the
   order's premise is wrong, and the report says where the time goes instead.
2. **One Python process for each test file.** `node --test` runs each file in a process of its own, so the helper
   is one per file, not one per run. It starts when a file first asks for it, answers requests over its standard
   input and output, and ends when the file ends (an `after` hook) and also when its input closes, so a crash or a
   failing test leaves nothing running. `uvCommand`'s check runs once a process, not once a call.
   - **Rendering and checking a profile** go through the command line's own entry point, `sensorium.cli.main(argv)`,
     called in the process with the same arguments as `uv run sensorium ...`, its output captured. A status that is
     not 0 is turned into an error whose message is the same as `uv()` gives today (`uv run <args> failed with
     status <n>: <stderr>`). Some paths of `cli.py` raise `SystemExit` with a message (lines 29 to 59 today), which a
     separate process reports as status 1 with the message on its error output: the helper catches it and does the
     same. `profile.test.mjs`'s assertion on `failed with status 2` then stands unchanged. No
     logic of the command line is copied.
   - **Reading a PNG** (`png_to_raw.py`) and **making a test picture** (`sensorium synth`, through `cli.main` too).
   - **The helper scripts** (`noise_seed.py`, `stroke_count.py`, `values.py`, `clips.py`, `strip.py`, `kernel.py`,
     `hash_values.py`, `tiny_png.py`, `edge_picture.py`, and any other `web/tests/*.py`): each becomes a function
     the process calls, keeping the script usable on its own from the command line. A script that patches a class
     (`noise_seed.py`, `stroke_count.py` patch constructors and methods) does it inside `try`/`finally` and undoes
     it, so that a second request in the same process gives the same answer as the first. A test of that: the
     same request twice gives the same output.
   - **Other calls** (`uv(['python', '-c', ...])` in `drifting.test.mjs`, `noise.test.mjs` and `floattools.mjs`,
     and the scripts that are not tests, `make_strips.mjs` and `measure_tracers.mjs`) stay on `uv` as they are.
     Say in the report which calls are left and what they cost in step 1's count.
3. **A check that the helper does not drift from the command line.** One new test file,
   `web/tests/pyhelper.test.mjs`, that renders one picture and one folder of three frames at `--fps 2` through
   `tests/profiles/example.json` both ways (the helper, and `uv run sensorium render` as a separate command) and
   holds the two to the same bytes, and that sends the same seed request twice and gets the same answer.
4. Nothing else changes: the same tests, with the same names, the same pictures and the same bounds. The only
   test file whose assertions may change is none: if one must, stop and report.
5. `web/README.md`, "Tests": the time `npm test` takes, and how the helper works.

## Measure

The same numbers as step 1, after the change: the whole time, each file's time, and the Python starts. Run each
of before and after once more and give both runs.

## Done when

- `npm test` passes here and in CI's `browser` job, with the same tests as before plus those of
  `pyhelper.test.mjs`, and every test name that was there before still there (compare the two runs' lists of
  names).
- The whole time is at most two thirds of what step 1 measured, on the same machine. If it is not, report the
  numbers and stop.
- Break checks, each made in the helper only and each failing a test: the intensity passed wrong; the profile's
  path swapped for another; `--fps` dropped for a folder; the seed request answered from a stale patch (the undo
  in `finally` removed, so the second request differs); the PNG read with its rows in reverse. The report lists
  each break and what caught it.
- `uv run pytest` still passes.

## Report

`docs/reports/WB-07.md`, on the order's branch: the timings before and after (whole, per file, Python starts),
the list of tests before and after, the breaks and what caught them, the CI run's result and head commit for
both jobs. Verified and not verified are kept apart.
