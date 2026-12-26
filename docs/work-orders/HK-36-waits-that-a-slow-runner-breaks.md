# HK-36: the last waits that a slow runner breaks

> **Status 2026-12-26:** done after two rounds and merged. Left: four tests that judge a time of the sound fail on a sixth of a core (`docs/reports/HK-36.md`, round 2).

**Branch:** `hk-36`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** six hours. Commit after each step.

## Decides

Between 21:00 on 2026-12-24 and 20:00 on 2026-12-25, 30 test runs passed and 24 failed. By their logs six to eight of the 24 had found a real fault. The rest failed because a runner was slow for a moment and a test did not wait for the thing it judged. Each such run costs half an hour and holds up what was ready to go live.

They were mended one at a time, after each had failed. This order goes through the rest before they fail. After it, a whole run fails for a fault and not for a slow machine.

No test gets weaker by it. A test that passes because it waits longer must still fail when the page is broken.

## What is known

`docs/page/tests.md`, "Tests", has the rules for a wait, and why each is there. Read it first. The kinds, with where they still stand on 06541f9:

1. **A test that judges the page's own clock against a slow machine.** `still-clip.test.mjs`, "Auto counts a slow save as nothing, and steps down over a photo that is slow to draw": it asks for a width of 500 and finds 480. With 14 copies at once on four cores it failed 12 of 14 at 295fbbc and 14 of 14 on another branch. With 6 copies it did not fail. One copy on a sixth of a core fails the same way ("480 !== 500"), which is the cheap way to see it. The page's Auto is right to step down there, as the machine is slow in truth. The test has to make the time a drawing takes its own, and not the machine's.
2. **A wait with a limit shorter than `ONE_STEP`, for a thing the page does and the test does not time.** About 150 lines in 30 files have a `timeout` of 20000 or less. Most wait for a first drawing, the camera, the sound's start or a loop of a clip. `comfort`, `sound-page`, `video-loop`, `video`, `hear-room`, `live-sound`, `opening`, `camera`, `camera-flip`, `sound-closed-page` and `tracers-video` have the most.
3. **Playwright's own click on a control while a draft plays.** This order takes one control, `page.locator('#closed-eyes').click()`, which stands in `paused-people` (four), `closed-eyes` (five), `after-images`, `press` and `still-clip` (two each). `sound-closed-page` failed so once ("locator.click: Timeout 15000ms exceeded", run 51754034483) and was mended. Of the other clicks take those you meet in a failed log.
4. **A count over a fixed stretch of time.** `hear-room` counts over 10 readings in a set second. "4 frames" and "12 frames were looked at" were such. Take `hear-room` and any other you meet in a failed log.
5. **A sleep before something is read.** `waitForTimeout` stands about 190 times in 40 files. Many are right: they say that nothing came. Look for those after which the test reads a thing that should have come.

`gh api repos/neb882/sensorium/actions/runs?status=failure` lists the failed runs, and `gh api repos/neb882/sensorium/actions/jobs/ID/logs` gives a job's log. Read the last twenty before you start, and note for each test whether it has been mended since.

## Files

May touch: `web/tests/*.test.mjs` and the test helpers beside them, `docs/page/tests.md`, `tools/ci_seconds.json`, `docs/reports/HK-36.md`.

May not touch: anything the page is made of, the Python, the CI's files, a bar a test holds, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If a slow machine shows a real fault of the page, do not mend it: write a short part on it in the report with how to see it.

WB-72 is changing `camera`, `places`, `save-video`, `savetools`, `still-clip`, `ui` and `version` at the same time. In those files change single lines and move nothing. It also changes `docs/page/tests.md` and `tools/ci_seconds.json`. Merge the session branch before step 6 and before your last push.

## Do

1. **`still-clip` first.** Show the failure with many copies at once, mend it, and show 14 of 14 with the same copies.
2. **The list.** Go through kinds 2 to 5 file by file. For each place decide one of four, and keep the decision in the report's table:
   - It waits for a step. Leave the limit out, and it gets `ONE_STEP`, which `openPage` sets. [Not in `press.test.mjs`, whose pages default to 45 seconds: set that to `ONE_STEP`. Nor in `first-paint.test.mjs` from line 181, whose bare pages have 30: give `ONE_STEP` by name.]
   - It judges a time. Leave it, with a word beside it that says so. The files under `ALONE` in `tools/ci_shards.py` are held to a clock, and many of their limits are of this kind.
   - The page would end the thing by itself: a camera or a chosen file after 20 seconds, a played save after 15. The test's limit stays under the page's, as at `lost-graphics.test.mjs:701`.
   - It waits for the wrong thing. Make it wait for the thing itself.
3. **Show it.** Run each test whose wait you changed, by `--test-name-pattern`, once as it is and once on a sixth of a core. A failure at a wait goes back to step 2. A failure of a time that the test judges, or of the test's own `{ timeout }`, is noted in the report and left alone. A sixth of a core, as root in a cloud container, holding node, the browser and the Python helper together:

   ```sh
   mkdir /sys/fs/cgroup/cpu/slow
   echo 16667 > /sys/fs/cgroup/cpu/slow/cpu.cfs_quota_us   # of 100000
   ( echo $BASHPID > /sys/fs/cgroup/cpu/slow/cgroup.procs; CHROMIUM_HEADLESS_SHELL=playwright node --test --test-name-pattern='...' web/tests/NAME.test.mjs )
   ```
4. **Break the page.** For every test whose wait you changed for another thing, and for one in ten of those that only got a longer limit, break what it guards and see it fail. Put the breaks in the report.
5. **The rules** in `docs/page/tests.md`: add what you learnt that is not there, in a line or two each.
6. **The jobs, evened out.** The eight browser jobs of run 51838764793 took 6.4, 15.2, 16.4, 25.2, 15.3, 16.7, 12.6 and 27.2 minutes, as new files were given guessed seconds. Take the middle time of each file over the last three whole runs that passed and your own (`python3 tools/ci_shards.py record LOG...`), so that the longest job is near the mean of the eight.

If time runs short, cut in this order: step 6, kind 4, kind 5, then the slowed runs of tests whose limit only grew. `still-clip` and kinds 2 and 3 are not cut.

## What would be wrong

A test that now passes on a broken page. A limit raised where the time is what is judged. A test file or a whole run that takes longer than it did. A retry loop round an assertion. A test taken out, or two made one.

## Done when

| Check | Today | The bar |
|---|---|---|
| `still-clip`, "Auto counts a slow save as nothing": 14 copies of that one test at once on four cores | 2 of 14 pass | 14 of 14, three times over. It still fails with the line in `web/app.js` that makes a save count as nothing taken out (`state.keepUp?.resized(...)` after the save), and with an Auto that never steps down |
| Every test whose wait changed, on a sixth of a core | not known | no failure at a wait |
| Every changed file, whole, as it is | passes | passes |
| Places of kinds 2 to 5 with a decision in the report | none | all |
| Breaks of the page noticed | | every one tried |
| `python3 tools/ci_shards.py show browser 8` with the new seconds | even by guessed seconds, 27.2 minutes in truth | every job under 17 minutes. The report gives CI's own eight times too |

CI on your branch passed, read by you on your head commit: its conclusion and its SHA.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/HK-36.md`: the table of places, by file, with the decision and why; the breaks; what you could not make fail and left alone; any real fault of the page you met.
