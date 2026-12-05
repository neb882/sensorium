# HK-08: the guard test that still times out on CI now and then

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-05:** for a builder. HK-06 mended this test once (`docs/work-orders/HK-06-two-page-tests-that-wait-on-the-videos-clock.md`,
> `docs/reports/HK-06.md`): read both first.

**Branch:** `hk-08`, from the commit this order is on.

**Why.** `web/tests/guard-page.test.mjs`, "a video that flashes by itself through the flashing effect: the guard still
acts, and its words do not say the effects made it" (line 369; the wait at line 376) failed again on 2026-12-05, on a
branch whose diff does not touch it (wb-41 at 732feea, run 47475989378, browser (1), job 145535578047). It passed on
the runs before and after. A failed job is not run again to get a pass, so the test is mended, and the page is where
the page is at fault.

HK-06 found that the clip, recorded at real time, was thinned by a loaded runner, and made it frame by frame
(`exactFlashingClip`, `web/tests/guardtools.mjs` line 124; `before()` calls it with `{ cycles: 4, seconds: 3 }` and the
levels `[0.5, 0.75]`, greys 128 and 191, `guard-page.test.mjs` line 29).
That was not the whole cause. What the job's log shows this time (read it with
`gh api repos/neb882/sensorium/actions/jobs/145535578047/logs`, at "the wait timed out after 15000 ms"):

- the video played to its end, 3 seconds, and stopped there (`currentTime` 3, `paused` true);
- the trace's last record is draw 45. The trace counts every draw, and the redraws that `pickSquare` and `setSlider`
  cause on the first frame are among them, so the new frames drawn were fewer: perhaps 10 to 15 a second, not 30;
- every draw had `damp` 1 and `note` false: the guard never acted. `video` was true: the page did see that the video
  itself flashes;
- the centre pixel of the last ten draws went 191, 96, 128, 96, 96, 128, 64, 96, 191, 191.

**What the reader found, to start from (not shown on a run):** the guard does not wait for a full window. It acts when
the output's worst area reaches 2 flashes in its 1-second window **and** is more than the input's
(`web/lib/guard.js` lines 144 to 146; `WINDOW`, `web/lib/flash.js` line 35). In this test the input flashes by itself,
so the output must flash more than the input does, and how much more depends on which frames happen to be drawn.
The levels are on the edge: with the effect at depth 1 the dark frame draws as grey 96 (191 times 0.5 is 95.5,
rounded), and the step from 96 to 128 is 0.0989 in luminance, just under the count's threshold of 0.1 for a swing; at
95.5 it would be 0.1014 and count. The trace shows such steps (96, 128, 96). In the reader's simulation of the guard
with rounded levels and uneven draw times, the guard acted in about 93 of 100 runs at 15 draws a second, 80 at 13,
43 at 11 and 34 at 10; with no rounding it acted every time down to about 12. So the likely cause is the clip's
levels together with a low draw rate, and a longer clip or a loop may not help.

## Do

1. **Make it fail here.** Slow the page's draws to 10 to 13 new frames a second
   (`Emulation.setCPUThrottlingRate` through `page.context().newCDPSession`, as `web/tests/frame-seek.test.mjs` lines
   102 to 109 do at rate 8; try 8, 16 and 32, and load on the machine's cores). Count new frames, not draws: each
   trace record has `at` and `time`. Say how often it fails at each load, out of how many runs.
2. **Find the cause,** and say whether the page is wrong or the test is. On a failing run, get the guard's own counts
   for each draw (the output's and the input's worst area; `app.js` from about line 1895 exposes `guardDrawn`,
   `counted` and `guardClock`) and say which of the two conditions was not met. Check the reader's finding about the
   step from 96 to 128. A viewer on a slow device sees only the frames that are drawn, so a guard that counts drawn
   frames is right to count them.
3. **Mend it.**
   - If the test stands on the edge of the count's threshold: give the clip and the effect levels whose every step
     is clearly a swing or clearly not one (say which steps and their sizes in luminance), and an effect rate that
     makes the output flash more than the input at 10 new frames a second as well as at 30. Say in the report why the
     test still holds the guard to the same thing.
   - If the page is at fault (a flashing picture a viewer does see, which the guard does not act on): the fix goes in
     the page, with a test that fails without it.
4. **Loosen nothing the test proves:** the guard acts on a video that flashes by itself when an effect flashes too,
   and its words do not blame the effects. A check taken out or widened needs a sentence in the report on why what it
   held still holds.
5. The test before it (line 354) plays `flashing` (line 24), which is still recorded at real time, the weakness HK-06
   found: make that clip frame by frame too, with levels clear of the threshold, and say what changed. Only these two
   tests use the two clips.

**If it cannot be made to fail** after a fair try: write the loads tried and the runs at each, make the wait's
failure say more the next time (the guard's own counts for each draw and the count of new frames), make the levels
clear of the threshold all the same if the reader's arithmetic holds, named as a guard without a shown cause, and stop
there.

## Files

`web/tests/guard-page.test.mjs`, `web/tests/guardtools.mjs`; `web/lib/guard.js` or `web/app.js` only where the page is
at fault; `docs/TESTS.md`'s row; `docs/reports/HK-08.md`. Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`,
`docs/PROGRESS.json` or `docs/LOG.md`. WB-42 is running on the rating page's files (`web/rate*`, `web/lib/sitting.js`,
`web/tests/rate-*`, `ratetools.mjs`, `.github/workflows/test.yml`): leave those alone.

## Checks

- It fails here under the load found before the mend and passes under it after, ten runs each.
- `node --test web/tests/guard-page.test.mjs` whole, the quick tests of `CLAUDE.md`, and CI on your head, the whole
  run: read its conclusion and its head SHA yourself. A failed job is not run again.
- `docs/reports/HK-08.md`: the cause, the load, the counts before and after, the mend, and what was not shown.
