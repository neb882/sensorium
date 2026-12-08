# HK-17: two camera-sound tests that fail on a busy runner

> **Status 2026-12-08:** built and merged into the session branch (cb6d5e9, CI run 48047917984 passed). Neither failure showed from load alone; each cause was shown by putting the fault in. Written by the main session from a failed CI run, with a reader's five findings written in.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `hk-17`, from the commit this order is on.

**Why.** CI run 48038495979 (branch `fx-67`, commit 0121495, job "browser (2)") failed in two tests that the branch's
change does not reach. Neither test file is touched by the branch, and the first uses its own test profile. The two
failed 80 seconds apart in the same job, where `node --test` runs several test files at once on four cores with a
software graphics card. Both tests have passed on the same code before (run 48014976736 on f322164). The reading here,
not proved: the runner was busy. A flake is mended and never run again.

1. `web/tests/hear-room.test.mjs`, "ticked, the room is heard live and the picture follows it, nothing is played, and
   unticking and Stop end the microphone" (line 198): `0.5 to 1.5 s after the edge at 10.16 s the level is
   0.9999682137088884 at most`. The test reads `cameraState().heard` every 20 ms for 14 seconds, finds the tone's edges
   from `energy`, and asks that `level` is under 0.2 from 0.5 to 1.5 seconds after a fall. On the failing run the level
   was still near 1 somewhere in that second. The reader's finding, to try first: no sound worker runs in this test
   (it never ticks `#play-room`), and `level` is smoothed over about 0.1 seconds (`web/lib/sound/live.js`), so it
   cannot lag a real fall by a second. A level near 1 for that second means the second was inside the tone: a false
   edge. `loud` (line 184) is `energy > 1e-3` read from one 5 ms block, so one empty or dropped block of the test's
   microphone, on a busy machine, makes a fall and then a rise in the middle of the tone. The failure's message gives
   only the fall's time and the level, so the log cannot settle it: put the edges and the `energy` readings round the
   edge into the message, and see it on a loaded machine.
2. `web/tests/live-sound.test.mjs`, "in a browser: the box plays the deliriant draft's sounds through a player with no
   input within 4 seconds of the tick, and every way out stops them within 0.1 seconds": `page.waitForFunction: Timeout
   10000ms exceeded` in `silentAfter` (line 717), called for the sound box turned off (line 803). `silentAfter` waits
   for `playing.level > 0`, acts, and waits for `playing.quietFrom >= t - 0.05`. `web/lib/camera.js` sets `quietFrom`
   only at the first silent window since the last sound (lines 259 to 264). If the player had already run dry before the
   act (the worker behind, and the page's last message from the player an old one), `quietFrom` is from before the act
   and never changes: the wait cannot pass. That is a guess from the code; find out whether it is what happened. The
   player reports about every 21 ms, so the page's figure is not old by much: the point is that the player can run dry
   between its last report above 0 and the act (`play-worklet.js` stops playing when its ring is dry, and a comment at
   lines 819 to 821 of the test says a worker's block took 845 ms on CI). `cameraState().playing` holds `restarts`
   and `longest` as well: put `quietFrom`, the act's time, `level`, `restarts` and `longest` into the failure's message,
   so that the cause is read and not inferred. `quietAfter` (lines 811 and 823) reads the page's clock from a 2 ms
   timer and may fail under load as well: it is in scope if check 1 shows it failing.

**What done means.**

- Find the cause of each failure. Say in your last message what you found and how you know (a figure, a log line, a
  run that shows it). If a cause is in the page and not in the test (the level heard really lags by a second, the
  player really runs dry), say so plainly: that is a finding about the page, and the mend then belongs in the page or
  is written down as a limit, not hidden by the test.
- Make both failures show on your machine first, by making the machine busy the way the runner is: run the target file
  while two or three other heavy browser test files of `web/tests/` run beside it (say which), as `node --test` does on
  CI. If that does not show a failure in ten runs, add a load of your own and say what it was. A mend of a failure
  never seen is a guess: if one of the two cannot be made to show at all, say so and say what the mend rests on.
- Mend each test so that a busy machine does not fail it and a real fault still does:
  - `hear-room`: the level still has to follow the tone. A page whose level does not fall after the tone stops must
    fail the test. An edge that must hold for a run of blocks before it counts is a fair mend; so is another that keeps
    this.
  - `live-sound`: every way out still has to stop the sound within 0.1 seconds by the audio clock. A way out that
    stops it late, or not at all, must fail the test. Waiting until the player is sounding in a report newer than some
    moment before the act is a fair mend. Taking any old `quietFrom` is not: it would hide a way out that stops late.
- No bound is loosened silently. If a figure in a test changes, the test's comment says what it was, what it is and
  why, and your last message lists every such change.
- No test is skipped, and no assertion is removed without saying which and why.

**Checks.**

1. Each of the two test files passes 5 times in a row with the load on, and 2 times with no load. Give the times.
2. Break check for `hear-room`: hold the level heard at its last loud value in the page (a break in `web/lib/` of your
   choosing, taken back after). The test fails. Paste the failing line.
3. Break check for `live-sound`: make the sound box's way out (line 803) stop the sound 0.3 seconds late (taken back
   after). The page tells the player to shut (`setPlaying` in `web/lib/camera.js`) and the worker tells it too
   (`play-worklet.js`), and on this way the worker's settings are not held, so a delay of the page's message alone may
   pass for the wrong reason: delay the player's own handling of `shut`, or both senders. The test fails. Paste the
   failing line.
4. `uv run pytest -q tests/test_readme.py tests/test_rules.py tests/test_progress.py tests/test_file_sizes.py
   tests/test_web_manifest.py` passes. `docs/TESTS.md` has a row for each of the two files (lines 160 and 161): if a
   row says something the mend makes untrue, such as how hear-room's edges are found, mend the row.
5. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.

**Bounds.** Change the two test files, their helpers, and `web/lib/camera.js` or the sound worker only where a cause
is found there. Change no profile and no effect. If `web/lib/` changes, a test that fails without the change comes
with it. No personal details, session identifiers or model names in any file.
