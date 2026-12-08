# HK-17: two camera-sound tests that fail on a busy runner

> **Status 2026-12-08:** written by the main session from a failed CI run; not read by a reader yet, not started.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `hk-17`, from the commit this order is on.

**Why.** CI run 48038495979 (branch `fx-67`, commit 0121495, job "browser (2)") failed in two tests that the branch's
change does not reach. Neither test file is touched by the branch, and the first uses its own test profile. The two
failed 80 seconds apart in the same job, where `node --test` runs several test files at once on four cores with a
software graphics card. Both tests have passed on the same code before (run 48014976736 on f322164). The reading here,
not proved: the runner was busy and the page's sound worker fell behind. A flake is mended and never run again.

1. `web/tests/hear-room.test.mjs`, "ticked, the room is heard live and the picture follows it, nothing is played, and
   unticking and Stop end the microphone" (line 198): `0.5 to 1.5 s after the edge at 10.16 s the level is
   0.9999682137088884 at most`. The test reads `cameraState().heard` every 20 ms for 14 seconds, finds the tone's edges
   from `energy`, and asks that `level` is under 0.2 from 0.5 to 1.5 seconds after a fall. On the failing run the level
   was still near 1 somewhere in that second.
2. `web/tests/live-sound.test.mjs`, "in a browser: the box plays the deliriant draft's sounds through a player with no
   input within 4 seconds of the tick, and every way out stops them within 0.1 seconds": `page.waitForFunction: Timeout
   10000ms exceeded` in `silentAfter` (line 717), called for the sound box turned off (line 803). `silentAfter` waits
   for `playing.level > 0`, acts, and waits for `playing.quietFrom >= t - 0.05`. `web/lib/camera.js` sets `quietFrom`
   only at the first silent window since the last sound (lines 259 to 264). If the player had already run dry before the
   act (the worker behind, and the page's last message from the player an old one), `quietFrom` is from before the act
   and never changes: the wait cannot pass. That is a guess from the code; find out whether it is what happened.

**What done means.**

- Find the cause of each failure. Say in your last message what you found and how you know (a figure, a log line, a
  run that shows it). If a cause is in the page and not in the test (the level heard really lags by a second, the
  player really runs dry), say so plainly: that is a finding about the page, and the mend then belongs in the page or
  is written down as a limit, not hidden by the test.
- Make both failures show on your machine first, by making the machine busy the way the runner is (other test files
  running beside, or a load you make). A mend of a failure never seen is a guess.
- Mend each test so that a busy machine does not fail it and a real fault still does:
  - `hear-room`: the level still has to follow the tone. A page whose level does not fall after the tone stops must
    fail the test.
  - `live-sound`: every way out still has to stop the sound within 0.1 seconds by the audio clock. A way out that
    stops it late, or not at all, must fail the test.
- No bound is loosened silently. If a figure in a test changes, the test's comment says what it was, what it is and
  why, and your last message lists every such change.
- No test is skipped, and no assertion is removed without saying which and why.

**Checks.**

1. Each of the two test files passes 5 times in a row with the load on, and 2 times with no load. Give the times.
2. Break check for `hear-room`: hold the level heard at its last loud value in the page (a break in `web/lib/` of your
   choosing, taken back after). The test fails. Paste the failing line.
3. Break check for `live-sound`: delay one way out by 0.3 seconds in the page (taken back after). The test fails.
   Paste the failing line.
4. `uv run pytest -q tests/test_readme.py tests/test_rules.py tests/test_progress.py tests/test_file_sizes.py
   tests/test_web_manifest.py` passes. If `docs/TESTS.md` rows for the two files say something the mend makes untrue,
   mend the rows.
5. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.

**Bounds.** Change the two test files, their helpers, and `web/lib/camera.js` or the sound worker only where a cause
is found there. Change no profile and no effect. If `web/lib/` changes, a test that fails without the change comes
with it. No personal details, session identifiers or model names in any file.
