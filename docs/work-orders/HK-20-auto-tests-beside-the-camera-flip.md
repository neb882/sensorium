# HK-20: the Auto tests, starved since the camera flip's tests joined their shard

> **Status 2026-12-08:** written by the main session after CI run 48080895676 failed on the session branch (04db826); not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page's tests. One round. A short report: `docs/reports/HK-20.md`.

**Branch:** `hk-20`, from the commit this order is on.

## Why

CI run 48080895676 on the session branch's 04db826 failed in browser shard 2, in three tests of `web/tests/draw-size.test.mjs`
(WB-51's Auto), each the same way:

```
not ok 161 - Auto: a 1280 by 720 video through the LSD draft at 1 falls behind and is drawn smaller, and the note says so
not ok 162 - a fixed choice of 1280 holds the same play at 1280 for twice as long as Auto took to step
not ok 163 - Auto's cap goes back on another profile and on another video, and not on a move of the intensity
  error: locator.waitFor: Timeout 15000ms exceeded. waiting for locator('#transport') to be visible
  (loadClip, web/tests/videotools.mjs:80, from draw-size.test.mjs lines 241, 261 and 278)
```

The same three failed the same way on `wb-54`'s e453e8a (run 48056937362). Since WB-51 merged, these tests failed on no
other run the main session searched (the forty most recent failed runs) until WB-54's code was in: on WB-54's own branch
and on the session branch, two of four runs. WB-54's builder found that the page does not move the headphones' box at a
flip and that draw-size passed on 41e533e, which had all of WB-54's page change, and put the failure down to load.

What WB-54 also added is a test file, `web/tests/camera-flip.test.mjs`, which draws the page from made-up cameras. CI
splits the test files into three shards by node's `--test-shard` (`.github/workflows/test.yml` near line 235), and node
runs a shard's files side by side. In run 48080895676 the flip tests ran in shard 2 at 14:31, and the three Auto tests
failed at 14:33. The Auto tests judge how fast the page draws, so a file beside them that draws hard can starve them.
That is the main session's guess and has not been shown.

`main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Show the cause.** Find which files ran beside draw-size in shard 2 of that run, and in a passing run before WB-54
   (the log names each test as it ends). Run draw-size alone, beside `camera-flip.test.mjs`, and beside the other files
   of its shard, at rest, three times each, and say when `#transport` shows after the clip is chosen and what holds it
   back (the page's first draw of the LSD draft at 1 at 1280 in software, the video's decode, or something else).
   Check also that `camera-flip.test.mjs` ends its made-up cameras and closes its pages when each test ends.
2. **Mend the cause where it lies.**
   - If a file leaves cameras, pages or browsers running past its tests, end them.
   - If the Auto tests cannot be judged fairly beside a file that draws hard, they may run apart: in their own CI job,
     as `rate-count` runs (`.github/workflows/test.yml` near line 276), or by another means you show to work. Say what
     it costs in CI's time.
   - If the page is slow to show `#transport` for a reason of its own, say so with figures; that is the page's to
     mend, in a test that fails without the mend.
3. **No bound of the Auto tests is loosened**: they judge the page's speed, and a longer wait would hide what they are
   for. A wait in `loadClip` may change only if step 1 shows the wait itself is wrong for every caller.

## Checks

1. The cause shown with figures, as step 1 asks.
2. `web/tests/draw-size.test.mjs` passes three times in the arrangement CI will use after your change, and
   `web/tests/camera-flip.test.mjs` passes once.
3. If a test file changed to end what it started: a check that fails without the change (for example, the count of
   live tracks or open pages after the file's last test). Break check: take the change back; it fails. Paste the line.
4. If CI's workflow changed: your pushed run shows the Auto tests where you put them, and the whole run passes. Say how
   long each browser job took, before and after.
5. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/tests/draw-size.test.mjs`, `web/tests/camera-flip.test.mjs`, `web/tests/videotools.mjs` only under step 3's
condition, `.github/workflows/test.yml` (where the Auto tests run; Actions' versions looked up, not remembered, as
CLAUDE.md says), `docs/TESTS.md` (their rows), `docs/PIPELINE.md` or `CLAUDE.md`'s line on how the browser tests are
split only if the split changes (say which line; the main session edits `CLAUDE.md` itself), and the report. The page
only under step 2's third case. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
