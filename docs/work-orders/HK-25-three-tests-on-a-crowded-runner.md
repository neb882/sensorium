# HK-25: three page tests that failed the deploy of bdec320 on a crowded runner

> **Status 2026-12-08:** written by the main session at 20:32, from the failed deploy run 48147497168; read, and revised at 20:44 from the reader's findings; a builder started at 20:45; test 1's second failure added at 21:11.
> **2026-12-08:** for a builder. Page tests, one round. A short report: `docs/reports/HK-25.md`.

**Branch:** `hk-25`, from the commit this order is on.

## Why

`main` at bdec320 (WB-56 and documents) failed its deploy, run 48147497168, so the published page still serves bdc38c2.
The same code passed the session branch's whole run on ec63424 (48141554325). The deploy ran while four branches' runs
were going, and browser shard 2 took 30 minutes. Three tests failed. A failed job is never run again, and no test is
skipped or loosened to pass. The logs are those of jobs 147765447869 (shard 1) and 147765447926 (shard 2) of that run
(`gh api repos/neb882/sensorium/actions/jobs/<id>/logs`).

A reader reproduced or traced each failure before this order went out. Its findings are below, with the mend the main
session chose for each. All three are faults of the tests: the page did what its README says.

## The three tests and their mends

### 1. `web/tests/video.test.mjs:429`, from line 472: the clip looped

"Times never go back across play, pause, a slider moved while paused and play again, and a redraw is told apart from a new
frame" failed with "after playing again: a new frame is the next number: 0 !== 18".

- **The cause.** The test's clip is 2 seconds (`makeClip`'s default, line 21). Under load the page draws 5 to 9 frames a
  second, so `advance(page, 0.3)` returns late: the reader saw the first pause at 1.57 s and 1.34 s of the clip at 15
  times throttling, and the second play then passed 2 s and looped (frames `16@1.84 17@1.94 0@0.00 1@0.14`). The README's
  "Video" section says a frame whose time is before the last drawn one is a jump, whose first frame is index 0
  (`web/app.js:401`). Index 0 was right.
- **The mend, in the test.** Give this test a clip long enough that its plays never reach the end, at 30 times
  throttling too, or have each step wait for a count of new frames and check that the clip's position is still short of
  its length. Do not loosen `assertHanded` or any other check. Say which and why.
- **At 30 times** the old test fails earlier, at the check that a frame's `seconds` equals its `presented` (`1.98066 !==
  1.947`), with the first play already at 1.98 s of the 2 s clip. Find whether the mend removes it. If it does not, report
  the cause with figures. If it is a fault of the page, say so and leave it for another order.

- **Added at 21:11: the same test failed again, another way.** The deploy of `main` 3d92442 (run 48157078509, browser shard 2,
  job 147799394871) failed in this test alone, at line 473: "a good number of new frames were drawn" (fewer than 8 new
  frames over the two plays of `advance(page, 0.3)`). A slow page draws too few frames in 0.6 s of clip, as it draws too
  many seconds of clip in the time `advance` waits. So the mend must hold both: steps that wait for a count of new frames
  (enough that the two plays give at least 8) on a clip long enough that the count is reached before its end at 30 times.
  The count of 8 is not lowered. Show the old test failing at line 473 too, if throttling gives it, and say at what rate.

### 2. `web/tests/save-panel.test.mjs:155`: the save ended between the click and the read

"A video of 640 by 480 saved at 360 pixels high ..." failed at `assert.equal(await page.locator('#saving').isVisible(),
false)` (`true !== false`), after `#save-open` was clicked "closed while it saves".

- **The cause.** The panel is open when the save starts. The click on `#save-open` closed it while the state was
  'saving'. The 1 second clip's save then ended before Playwright's separate `isVisible` call ran, and `saveBox('done')`
  opens the panel when a save ends (`web/app.js:2122`), so the read found it open. (Had the click come after the save
  ended, it would have closed the open panel and line 156's "Saving" would have failed instead.)
- **The mend, in the test.** Click and read in the same task, as HK-24 did. `startSave` sets 'saving' at once and the
  button calls it directly (`web/app.js:2686`), so one `page.evaluate` can click `#save-video`, click `#save-open`, and
  read `#saving`'s visibility and `#save-open`'s words before it returns. The test then waits for the save to end and
  checks that the panel opens, as now.
- **Showing the old test fails.** The reader ran it 5 times (2 at rest, 2 at 15 times, 1 at 30 times), and it passed every
  time: throttling slows the click and the save alike. So show it by force. Put a wait in a copy of the old test, between
  the click and the read, until `data-state` is no longer 'saving'. The copy must fail at line 155. The same wait cannot be
  put inside the mended test's single `evaluate`. Keep the copy out of the commit and give its output in the report.

### 3. `web/tests/live-sound.test.mjs:903`: the page's start was the runner's

"The box plays the deliriant draft's sounds ... within 4 seconds of the tick" failed: "ticked after a fresh start of the
camera, the first sound came after 10.977 s", against 10.

- **The cause.** By the page's thread the 11 seconds went to the module (`addModule` of a 5 KB file, `web/lib/camera.js`
  about line 380) taking 4.44 s, the worker starting 3.2 s after it was made, ready at 8.83 s, the first release at 9.89 s
  and the first sample at 10.98 s. By the audio clock the first sample came 2.148 s after `resumed` (the context running,
  8.829 s). That is over the 1.66 s the design leads by and inside HK-21's `FIRST_AFTER_RESUMED` of 2.5 s (line 921). The
  lateness was the start before `resumed`, where the page only fetches and compiles. That time is the runner's.
- **The mend, in the test.** Judge every tick of this test as HK-21 judged the busy-thread test (lines 943 to 947): the
  first sample that is not 0, by the audio clock, from `playing.steps.clock.resumed`, over 1.0 s and at most
  `FIRST_AFTER_RESUMED`. That covers the first tick (its 4 seconds), the tick "again" (line 881), the third (891) and the
  fourth (903). Keep each from-the-tick figure in its message and in the printed line. Change the test's title to say what
  it now judges. No bound in seconds is raised.
- **Showing the old test fails.** At rest it passed in 23 s and at 15 times in 48 s. At 30 times it failed at the first
  tick (4.937 s against 4). Show that failure, and show the mended test passing at 30 times with its from-`resumed`
  figures. If the mended test fails at 30 times, report where and why, with the steps.

## Checks

1. Call `throttle(page)` from `web/tests/guardtools.mjs` on each of the three tests' pages, so that
   `SENSORIUM_CPU_THROTTLE` slows them. It does nothing when the variable is not set, so CI is unchanged.
2. Each mended test passes 3 times at rest and 3 times at 15 times throttling. Run each once at 30 times and report it.
   On this machine (4 cores) that is about 6 minutes in all.
3. Each old test fails as shown above: test 1 at 15 times (the reader saw `0 !== 17` and `0 !== 18`), test 2 by the forced
   wait, test 3 at 30 times. Give each failure's message.
4. The touched files' other tests pass, and the quick Python tests pass.

## Bounds

The three test files, their helpers (`web/tests/*tools.mjs`), `docs/TESTS.md`'s rows for the files touched, and the report.
No page file changes: if the builder finds a fault of the page, they report it and stop for it. The main session keeps
`docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the touched test files and the quick Python tests before each
commit, push to `hk-25`, and read the CI run on your head.
