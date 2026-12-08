# HK-20: the Auto tests, timed out since the camera flip's tests joined the suite

> **Status 2026-12-08:** written by the main session after CI run 48080895676 failed on the session branch (04db826); read by a reader (six findings, written in); a builder started on `hk-20` at 15:04; built (`docs/reports/HK-20.md`), its job `auto` passed in run 48101433965, merged into the session branch at 16:41; `main` after CI.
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

What is known of the cause, and what is not:

- **WB-54 added a test file, and that moved `draw-size` to another shard with other neighbours.** CI splits the files by
  node's `--test-shard=N/3` (`.github/workflows/test.yml:235`), which deals them out by their place in the list. With
  `web/tests/camera-flip.test.mjs`, 121 files, `draw-size.test.mjs` is the 7th file of shard 2. Without it, 120 files, it
  was the 7th file of shard 1. Every file after `camera-flip` in the list changed shard, so `draw-size` now runs beside other
  files, not just beside one more. (The main session counted this from the files in byte order; check node's order.)
- **The flip test was already made light in the failing run.** c66e66a ("a light profile for the flip test", the `LIGHT`
  profile drawn at 640, `camera-flip.test.mjs:15-42` and `:231-233`) is in 04db826. So the guess that the flip test's
  drawing starves the Auto tests is weak. `camera-flip` is the 2nd file of its shard, and node starts about three files of a
  shard at once on CI's 4 cores, so it may not have overlapped `draw-size` at all.
- **No leak was found by reading.** `camera-flip` closes its browser and server in `after` (lines 46-55), and every test
  closes its page in `finally` (lines 111-121), which ends the made-up cameras and microphone.
- **What `#transport` waits on.** It is shown by `show()` (`web/app.js:1878`), which `loadPicture` calls after
  `await openVideo(blob)` (`web/app.js:1830-1833`), and the first draw comes after it (`scheduleDraw()` at the end of
  `show()`). `openVideo` (`web/lib/video.js:174-195`) waits for `loadeddata`, moves to 1e9 where the duration is not
  finite, moves back to 0 and waits for `frameReady`. Before each `loadClip`, `lsd(page, 1)` (`draw-size.test.mjs:203-208`)
  has the page drawing its 512 by 288 test video through the LSD draft at 1, on the main thread, while the new clip
  decodes. Playwright's wait is 15 seconds (`support.mjs:98`).

`main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Show the cause.**
   - From the logs of run 48080895676 and of the last passing run before WB-54, list each shard's files and say which
     ran at the same time as `draw-size` (the log names each test as it ends).
   - In the page, time by `performance.now()` the steps from the clip chosen to `#transport` shown: `loadeddata`, each
     move's `seeked`, `frameReady`, and `hidden = false`. Do it with the LSD draft drawing at 1 and with it at 0, alone
     and under load.
   - Run CI's shard as CI runs it: `node --test --test-concurrency=3 --test-shard=2/3 "web/tests/*.test.mjs"`, three
     times, and the same shard of the commit before WB-54 (a worktree of it) for comparison. Check node 22's default
     concurrency and its order of files in its documents, and say what you found.
   - Say which of these held `#transport` back: other files' load, the decode of the 1280 by 720 clip, the page's own
     draw starving the main thread, or something else.
2. **Mend the cause where it lies.**
   - **The page is slow to show `#transport` for a reason of its own** (for example, its draw starves the decode, or a
     move to 1e9 decodes the whole clip): that is the page's to mend, with figures, in a test that fails without the mend.
     A visitor on a slow machine waits for it too.
   - **The Auto tests cannot be judged fairly beside other files**: they may run in a CI job of their own. The pattern is
     `rate-count`: its files match `*.test.mjs` and skip themselves unless an environment variable is set
     (`sceneTests` in `web/tests/ratetools.mjs:113-120`). Here keep `npm test` running the Auto tests as it does now. For
     example, they skip in a shard only where the shard's step sets a variable, and a job of their own runs them with it
     unset. The new job must be judged by `result` (`needs` and `needs.<job>.result`, `test.yml` near line 290), and
     `tests/test_ci.py` must hold that it is. Say what the job costs in CI's minutes.
   - **A file leaves cameras, pages or browsers running past its tests** (none was found by reading): end them.
3. **No bound of the Auto tests is loosened.** They judge the page's speed, and a longer wait would hide what they are for.
   A wait in `loadClip` may change only if step 1 shows the wait itself is wrong for every caller.

## Checks

1. The cause shown with figures, as step 1 asks.
2. The arrangement CI will use after your change, run three times with `--test-concurrency=3`: the shard that holds
   `draw-size`'s Auto tests, or their own job's command. It passes each time, and `web/tests/camera-flip.test.mjs` passes
   once.
3. A page mend: a test that fails without it. Break check: take the mend back; it fails. Paste the line.
4. A change to CI's workflow: your pushed run shows the Auto tests where you put them, and the whole run passes.
   `uv run pytest tests/test_ci.py` passes, and fails with the new job left out of `result`'s `needs`. Give each browser
   job's minutes in your run and in run 48080895676, and say that the shards' files differ between the two.
5. A file changed to end what it started: a check, taken before its pages close, that fails without the change.
6. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and its
   head SHA. Never run a failed job again.

## Bounds

`web/tests/draw-size.test.mjs`, `web/tests/camera-flip.test.mjs`, `web/tests/videotools.mjs` only under step 3's
condition, `.github/workflows/test.yml` (Actions' versions copied from its other jobs, or looked up as CLAUDE.md says),
`tests/test_ci.py`, `docs/TESTS.md` (the rows of the files changed), `docs/PIPELINE.md`'s line on how the browser tests
are split only if the split changes (say which line; the main session edits `CLAUDE.md` itself), and the report. The page
(`web/app.js`, `web/lib/video.js`) only under step 2's first case. No personal details, session identifiers or model
names in any file. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
