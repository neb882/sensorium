# HK-25: three page tests that failed the deploy of bdec320 on a crowded runner

> **Status 2026-12-08:** written by the main session at 20:32, from the failed deploy run 48147497168; for a reader.
> **2026-12-08:** for a builder. Page tests, one round. A short report: `docs/reports/HK-25.md`.

**Branch:** `hk-25`, from the commit this order is on.

## Why

`main` at bdec320 (WB-56 and documents) failed its deploy, run 48147497168, so the published page still serves bdc38c2.
The same code passed the session branch's whole run on ec63424 (48141554325). The deploy ran while four branches' runs
were going, and browser shard 2 took 30 minutes. Three tests failed. Each is a fault to find, in the test or in the page,
and to mend with a test that fails without the mend. A failed job is never run again, and no test is skipped or loosened
to pass.

1. **Browser shard 1, `web/tests/live-sound.test.mjs:903`** ("the box plays the deliriant draft's sounds through a player
   with no input within 4 seconds of the tick, and every way out stops them within 0.1 seconds"): "ticked after a fresh
   start of the camera, the first sound came after 10.977 s", against a bound of 10. Its steps from the tick, by the
   page's thread: module 4.442 s, worker made 4.447, worker started 7.689, ready 8.83, worker fed 8.838, worker released
   9.892, first sample seen 11.133. HK-18 and HK-21 mended earlier lateness in this file.
2. **Browser shard 2, `web/tests/save-panel.test.mjs:155`** ("a video of 640 by 480 saved at 360 pixels high as a smaller
   file ..."): after `#save-video` is clicked, the test waits for `data-state` 'saving', clicks `#save-open` ("closed
   while it saves") and asserts `#saving` is not visible: it was visible (`true !== false`).
3. **Browser shard 2, `web/tests/video.test.mjs:429`**, from line 472 ("times never go back across play, pause, a slider
   moved while paused and play again, and a redraw is told apart from a new frame"): "after playing again: a new frame is
   the next number: 0 !== 18". A new frame was handed index 0 where 18 was due.

The logs are those of jobs 147765447869 (shard 1) and 147765447926 (shard 2) of run 48147497168
(`gh api repos/neb882/sensorium/actions/jobs/<id>/logs`).

## What to build

For each of the three:

1. **Find the cause.** Reproduce it, slowing the page's processor with `throttle(page)` from `web/tests/guardtools.mjs`
   (`SENSORIUM_CPU_THROTTLE`, HK-24) or by running the shard's tests side by side, and say what happens, with figures.
   Say whether it is a fault of the page that a visitor on a slow device could meet, or of the test alone.
   - For 3 in particular: say whether the clip of the test reached its end and looped (WB-53 loops a chosen video), was
     sought, or was loaded again, and what the README's "Video" section says an effect is handed then. If the page hands
     index 0 to a frame that is not the first of a run, that is a fault of the page.
   - For 2: say whether the click on `#save-open` came after the save had ended, and what the panel does then.
   - For 1: say where the 11 seconds went, and whether the module's 4.4 seconds to load is the page's or the runner's.
2. **Mend it.** A fault of the page is mended in the page, with a test that fails without the mend. A race in a test is
   mended in the test so that it judges the same thing on a slow runner: read the page in the same task as the event it
   waits for, as HK-24 did, or wait for the state it needs and not a fixed time. A bound in seconds is not raised unless
   the report shows the time is the runner's and not the page's, and then by the figures measured.
3. **Hold it under a slow processor.** Each mended test passes three times at rest and three times at 15 times throttling,
   and the old test fails at least once under the same conditions (show it). Say what 30 times does.

## Bounds

The three test files and their helpers (`web/tests/*tools.mjs`), and, for a fault of the page, the page's file that holds
it (say which before changing it, and keep the change to the fault). `docs/TESTS.md`'s rows for the files touched, and the
report. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the touched test files and the
quick Python tests before each commit, push to `hk-25`, and read the CI run on your head.
