# WB-18: three guard tests that lost time on a slow runner

> **Status 2026-12-02:** done by the lane itself (a change smaller than an order), from the mends WB-15's builder made
> and proved under a slowed processor, with one mend of the lane's own. Asked for by the orchestrator on 2026-12-02.

**Branch:** `wb-18-guard-page-timing`, from `lane-page`. **Files:** `web/tests/guard-page.test.mjs` only.

## Decides

Whether three subtests of `web/tests/guard-page.test.mjs` hold their point on a runner of any speed. They failed on CI
on branches that do not touch the page (fx-16 9b1b424, f214d3d, lane-page b23a7c1 and 742d3b7, and the deploy of main
at e02bff6). The guard is not wrong in any of them: each test measured with the wall clock or a fixed count of draws
what the guard does in the video's own seconds.

## What each lost, and the mend

| Subtest | What it assumed | Mend |
|---|---|---|
| "Try the effects again" lets d climb (137) | each step of d under 0.1, which needs about 10 draws a second; a slow runner drew 7.5 (d 0.049, 0.1155, 0.182) | each draw's d beside the second of the frame drawn; every step of d is half the frame's own step of seconds (held to 0.5 s), exactly, as `web/lib/guard.js` climbs |
| a jump forward keeps d (144) | d read before a round trip to the page, while frames went on climbing (0.3505 then 0.4835) | the d of the last draw is read in the same step as the slider's input event; the first frame after the jump has that d exactly |
| the clip that flashes for 2 seconds is softened and comes back (149) | draws counted at 30 a second ("about 3.0 seconds") | the time is the video's own, from the first softened frame drawn to the last |

## Done when

The three pass here three times in a row and on CI; each fails as it was under a slowed processor and passes after.

## Evidence

- WB-15's builder (its report, round 2, `docs/reports/WB-15.md` on `wb-15-test-clip-in-the-page`) ran them under CDP
  `Emulation.setCPUThrottlingRate` 12: the old "jump forward" and "Try" failed 4 of 5 and 1 of 5 runs, the old "down for"
  3 of 3 (2.1 to 2.2 seconds); the new ones passed 3 of 3 each (3.80 to 3.87 seconds). At a rate of 20 the "Try" test
  timed out before and after; the cause was not found.
- The lane's own mend: the new "Try" test failed here once without a draw between the start of its record and the
  click ("d climbs from 0 (0.0165, 0.0335)"): the record began with the first climbing draw. The record now starts with
  the draw on show. With it, the three passed 3 of 3 here (down for 3.80 to 3.97 seconds).
