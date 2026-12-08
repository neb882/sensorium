# HK-23: the WB-30 test on the test video, which fails when the new track comes in after the loop

> **Status 2026-12-08:** written by the main session from CI run 48108749223 and three earlier failures of the same test; read by a reader (nine findings, written in: the retry path, what `LEAD` does, a repro that fails, where the constants live, what `soundState()` gives, the shared helper's other callers, the second change, the breaks, `docs/TESTS.md`); a builder started on `hk-23` at 17:20; built (`docs/reports/HK-23.md`), CI passed on 97dcf2b (run 48120967574), merged into the session branch at 18:13; `main` after CI.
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
track made last *was* heard (`heard.serial` equal to `made.serial`), at 0.8 to 0.9 seconds of the clip, just after the loop.

The page waits for the loop on purpose. In `web/lib/sound/player.js`'s `bringIn`:

- A clip that loops, while playing, waits for the loop when `seconds + FADE + AFTER > end`, with `seconds = timeOn() + LEAD`
  (lines 422-433). `LEAD` is 0.75 (`player.js:34`), `FADE` 0.05 and `AFTER` 1.0 (`web/lib/sound/compose.js:36-38`). On the
  10-second test video it waits once the video is past 8.2 seconds. The wait is `(end - timeOn()) / rate + 0.05`.
- There is a second way there. After `switch`, the answer is thrown away and asked again further on if `position() >
  latest` (lines 441-442), where `latest` is about 0.25 seconds ahead of the video. So on a slow runner, where the worker's
  crossfade and its transfer take more than about 0.25 seconds, each try costs time and walks the video forward. A track made
  at 7.9 seconds can be retried past 8.2 and then wait for the loop.
- `LEAD` is not a delay: it sets where the track comes in (`at`, line 434). After the loop `timeOn()` is about 0.05, so
  `heard.at` is about 0.8 to 0.9, as in the table. The delay is the retries, the wait for the loop and its 0.05 seconds, and
  the worker's last crossfade.

So the test's "within 2 seconds of the track being made" cannot hold when the page waits for the loop, which it does by its
own rule near the end of a short clip that loops.

## What to do

1. **Make it fail here as on CI.** In a scratch copy (not committed), slow the sound worker (`web/lib/sound/worker.js`, which
   is synchronous, lines 62-113) with a busy spin: about 2 seconds at the start of the `render` branch (line 81) and about
   0.3 to 0.4 seconds at the start of the `switch` branch (line 88). The page's thread stays free. Run the test and report
   that it fails as CI's did, with the video's time when the track was made, how many tries `bringIn` made if you log them,
   and `LEAD`, `FADE` and `AFTER`.
2. **Judge by what happened.** Change `changeWhilePlaying` (line 188):
   - Sample the video's time when the new track is made: make the `made.serial > newer` wait (line 193) return
     `{ at: s.videoTime }` and read it with `.jsonValue()` (a bare number can be 0, which is falsy). Call it X. The old
     `timeBefore` (line 191) is read before the change, which is the wrong moment for this.
   - Where `loops` is given (it is the clip's length in seconds; say so in the comment), wait for `heard` for up to
     `within + (loops - X) + 0.05` seconds.
   - If `heard.at` is below X, the track came in after the loop by the page's rule (with or without retries): require that
     `soundState().videoTime` is at most `within` plus 0.05 at the moment `heard` is seen. Otherwise require, as now, that it
     was heard within `within` seconds of the track being made. A track that comes in without the loop always has
     `heard.at >= X + LEAD`, so the two cases do not mix.
   - Keep the checks after it (the track plays, in step with the video, not more than 1.5 seconds ahead).
   - The page is not changed, and the test imports nothing from it for this.
   - The widening applies to every caller that passes `loops`: both changes of the 6-second clip's test (lines 215 and 221)
     and both of the test video's (lines 236-237). The course test (line 282) passes no `loops` and stays as strict as now.
     Name all of them in the report.
3. **Show it still bites.**
   - Break (a): remove `this.heard = { serial: this.made.serial, at: at / this.rate };` in `bringIn` (line 445). The test
     fails in a plain run.
   - Break (b): in the loop wait, `+ 0.05` becomes `+ 5`. Run it with step 1's delays: the test fails.
   - Restore both, and report the failing lines.

## Checks

1. Step 1's run, with its figures.
2. The mended file passes here three times at rest and three times with `for i in 1 2 3; do (while :; do :; done) & done`
   running (stop the loops after), and once with step 1's delays.
3. Step 3's two breaks fail as said.
4. The quick Python tests (`CLAUDE.md`, "Checks").
5. CI on the pushed commit: the run's conclusion and head SHA in the report. A failure in another file is named and left.

## Bounds

- `web/tests/sound-page.test.mjs`; `docs/TESTS.md`'s row for it (line 133, which says "within 2 seconds of the track being
  made": add "or within 2 seconds of the loop where the page waits for it (`bringIn`)"); `docs/reports/HK-23.md`.
- No page change. No other test file, no new test file (a new file reshuffles the shards), no workflow change, no timeout
  raised but the one step 2 computes.
- Branch `hk-23`, from the session branch's head given in the builder's prompt.
