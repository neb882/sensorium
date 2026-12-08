# HK-19: the save with a late clock, on a busy runner

> **Status 2026-12-08:** written by the main session after CI run 48078838847 failed on `hk-18` (35396a6) in a test HK-18 does not touch; read by a reader (seven findings, written in below: the save's one place of moves and its real reasons, the late clock cannot cause the extra moves, how a test reads the reasons, the break check); a builder started on `hk-19` at 14:41. Built on `hk-19` (8a6b3b0; CI run 48086755567 passed whole) and merged into the session branch at 15:21.
> **2026-12-08:** for a builder on the page. Page tests. One round. A short report: `docs/reports/HK-19.md`.

**Branch:** `hk-19`, from the commit this order is on.

## Why

CI run 48078838847 on `hk-18`'s 35396a6 failed in browser shard 1, in a test of saving that HK-18 does not touch (HK-18
changes how the first sound in headphones is timed):

```
not ok 413 - a browser whose VideoFrame times are 5 ms later than the presenting callback's (HK-15): the save checks the
  clock once on a paused frame and does not trust it, so it goes back for no frame as read late; both saves of the disc
  have all 48 frames, each its own at its own time, and the late clock costs at most 2 moves more
  location: web/tests/save-video.test.mjs (the pageTest helper's line 47; the test's body near lines 512 to 545, its init
  near 486 to 510)
  error: 'the save with the late clock made 5 moves, the save with its own 1'
# moves of the save's video and VideoFrames made late: {"disc-clock-own":{"moves":1,"late":0},"disc-clock-late":{"moves":5,"late":1}}
```

Both saves had all 48 frames, each at its own time and its own picture. Only the count of moves failed. `main` takes only
a commit whose whole suite passed. A failure is mended, never run again.

## What the reader found (to start from, not to take on trust)

1. **The save moves its video in one place,** `seekOnce` (`web/lib/save-video.js` near line 535), reached through
   `seek()` from `find()`, `lastFrame()` and `search()`. It records no reason. The moves and their reasons are:
   - **end:** the seek to `duration` in `lastFrame` (near line 677). The save with its own clock made one move, almost
     certainly this one.
   - **away:** the move away before attempts 2 and 3 of `find` (near line 548), and in `lastFrame` on a retry (near 676).
   - **skip:** `walk` stepping back after a skip (near line 577), and the go-back for each entry of `this.back` (near
     line 704).
   - **search:** HK-13's moves in `search` (near line 660).
   - **read late:** the go-back for a frame read as late (near lines 750 to 754), which sets `this.back`.
2. **The late clock cannot cause the extra moves.** In the late-clock save `checkClock` finds the 5 ms difference over
   `WITHIN` (0.0005, near line 67), so the clock is not trusted, `showing` is null, and the read-late branch cannot
   fire. The 4 extra moves were made for load (a skip, a search or a retry). What HK-15 guards is that no move is made
   for a frame read as late when the clock is not to be trusted. A count of all moves held to the other save's cannot
   tell that from load.
3. **The test cannot read the save's insides today.** It saves through the page's button; `VideoFrames` is not
   exported, `saveVideo` returns `{ blob, frames, seconds, fps, ... }` (near line 1090), and the page's last save is
   private to `app.js`. Tests that call `saveVideo` in the page exist (`save-video.test.mjs` near line 949,
   `save-hidden.test.mjs` near line 161). A `Dropped` retry makes a new `VideoFrames` (near line 1059), so a record kept
   on one `VideoFrames` would lose the earlier attempt's moves.
4. `saveMoves` counts every move of any video not in the page, not only the save's. Nothing else seeks during these
   saves, so the 5 is probably the save's own, but it is not proven.

## What to do

1. **Record why the save moves.** Every move made by `seekOnce` is recorded with its reason (`end`, `away`, `skip`,
   `search`, `read-late`) and the time it moved to, in a list kept in `saveVideo`'s own scope across retries, and handed
   back on its result (for example `moves: [{ reason, to }]`). The `read-late` reason is tagged where the read-late
   branch sets `this.back` (near line 750), so that the `find` that makes the move can tell it from a skip's go-back.
   At no cost a visitor would notice.
2. **The late-clock test holds what HK-15 guards, exactly:** it calls `saveVideo` in the page, as the test near line
   949 does, for both saves (its own clock and the late one), and holds:
   - the late save makes **no** `read-late` move;
   - the late save makes at least 1 and at most as many late VideoFrames as it made attempts (each retry checks the
     clock again);
   - both saves keep all 48 frames, each at its own time and its own picture (unchanged).
   The count of all moves by reason is printed for both saves, not held. This replaces the bound of "at most 2 more"
   with an exact check of the thing the bound stood for; it is not a loosening. The same test through the page's
   button may stay beside it if you judge that worth its time; say which.
3. **Mend the page only if it is the page's fault.** The reader expects none (finding 2). If a `read-late` move shows in
   the late save, mend that, with a test that fails without the mend.

## Checks

1. The reasons shown: both saves' moves by reason, at rest and under load, three runs each. Under load means three busy
   node loops (the machine has 4 cores) started before the file and stopped after it. If no extra move appears in three
   loaded runs, say so; the test is reason-based all the same.
2. **Break check:** make the save trust the clock again (for example `this.clock = true` in `checkClock`, near line
   767), taken back after. The late save then goes back for every frame as read late; the test fails on the count of
   `read-late` moves. Paste the line.
3. If the page's choice of frames changed (step 3): a test that fails without the change, and its break check.
4. `web/tests/save-video.test.mjs`, `web/tests/save-hidden.test.mjs` and `web/tests/hears-page.test.mjs` pass (each
   calls or reads `saveVideo`).
5. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/lib/save-video.js` (the record of moves, and a mend only if step 3 needs one), `web/tests/save-video.test.mjs`,
`docs/TESTS.md` (its row) and the report. No change to how a save picks or keeps frames unless step 3 needs it, and none
to `web/app.js`. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
