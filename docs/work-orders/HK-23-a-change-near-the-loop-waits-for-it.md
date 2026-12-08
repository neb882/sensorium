# HK-23: the WB-30 test on the test video, which fails when the new track is made near the loop

> **Status 2026-12-08:** written by the main session from CI run 48108749223 and three earlier failures of the same test.
> **2026-12-08:** for a builder on the page's tests. One round. A small report file: `docs/reports/HK-23.md`.

## Why

`web/tests/sound-page.test.mjs`'s test "the same on the test video, which loops: a change at 6 seconds of its 10 is heard
within 2 seconds of the track being made (WB-30)" (line 225) fails now and then on CI. The main session found four failures
in the CI logs it kept, against about 20 passes:

| when | where | `made.took`, ms | `heard.at`, s | video time at the failure, s |
| --- | --- | --- | --- | --- |
| 2026-12-03 21:16 | AU-15's run | 1922.8 | 0.881 | 0.305 |
| 2026-12-04 14:31 | a run of 1246d20 | 1025.2 | 0.871 | 0.372 |
| 2026-12-07 22:55 | a run, shard 2 | 981.8 | 0.898 | 0.400 |
| 2026-12-08 16:3x | run 48108749223 (`hk-20`, 2663377), shard 3 | 944.2 | 0.809 | 0.261 |

Each time it is the first change (a profile with a sound list), and each time the state printed after the wait shows the
track made last *was* heard (`heard.serial` equal to `made.serial`), at about 0.8 to 0.9 seconds of the clip, just after the
loop. So the new track came in after the loop, more than 2 seconds after it was made.

The main session's reading of the cause (check it): the page waits for the loop on purpose. In
`web/lib/sound/player.js`'s `bringIn` (lines 422-432), a clip that loops, while playing, with
`seconds + FADE + AFTER > end` (where `seconds` is the video's time plus `LEAD`) waits for the loop and tries again. The test
starts the change at 6 seconds of the 10-second test video. On a slow runner, choosing the profile and making the track
(up to 1.9 seconds) carries the video near enough to 10 seconds that the track must wait for the loop, and the wait for the
loop plus `LEAD` is more than the test's 2 seconds.

## What to do

1. Confirm the cause: show, on this machine, a run of the test where the track is made late enough that `bringIn` waits
   for the loop (for example by holding the render answer in the worker for a second or two in a scratch copy, not
   committed), and that it fails as CI's did. Report the video's time when the track was made, and `LEAD`, `FADE`, `AFTER`.
2. Mend the test so it judges what WB-30 is about: a change is heard within 2 seconds of the track being made, unless the
   page waits for the loop by design, in which case within 2 seconds of the loop. `changeWhilePlaying` can read the video's
   time when the track is made and the clip's length, and widen its wait only where the page's own rule says it waits for
   the loop (use the page's exported constants, not copied numbers). The first WB-30 test in the file (line 205) already
   takes the clip back to half a second before its second change for a related reason; keep its behaviour.
   - A change of the page is allowed only if step 1 shows the page is at fault (for example, a wait for the loop that is
     longer than its rule says). Then say so in the report before changing it.
3. Show the mended test still fails when the page does not bring the new track in: break `bringIn` so the new track is
   never committed (or is committed one loop late), and report that the test fails, then restore it.

## Checks

1. Step 1's run, with its figures.
2. The mended file passes here three times at rest and three times with `for i in 1 2 3; do (while :; do :; done) & done`
   running (stop the loops after).
3. Step 3's break fails the test.
4. The quick Python tests (`CLAUDE.md`, "Checks").
5. CI on the pushed commit: the run's conclusion and head SHA in the report. A failure in another file is named and left.

## Bounds

- `web/tests/sound-page.test.mjs`, `docs/TESTS.md`'s row for it, `docs/reports/HK-23.md`.
- `web/lib/sound/player.js` only to export a constant the test needs, or as step 2 allows.
- No other test file, no new test file (a new file reshuffles the shards), no workflow change, no timeout raised beyond what
  the page's own loop rule asks.
- Branch `hk-23`, from the session branch's head given in the builder's prompt.
