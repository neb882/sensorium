# HK-18: the first sound in headphones, late on a busy runner

> **Status 2026-12-08:** written by the main session after CI run 48065792795 failed on the session branch (a5feac7); not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round. A short report: `docs/reports/HK-18.md`.

**Branch:** `hk-18`, from the commit this order is on.

## Why

CI run 48065792795 on the session branch's a5feac7 failed in one test, in browser shard 3:

```
not ok 135 - in a browser: the box plays the deliriant draft's sounds through a player with no input within 4 seconds of the tick, and every way out stops them within 0.1 seconds
  location: web/tests/live-sound.test.mjs:799:1
  error: 'the first sample that is not 0 came 5.073 s after the tick'
```

Nothing on that branch touches the page's own sounds in headphones (AU-21): it carries FX-67 (the misreading) and WB-54
(the camera's flip). The same test passed on main and on both branches before. It is known to be slow on a slow
device: `docs/PROGRESS.json` notes that CI's runner once took 7.5 seconds for a third tick (the test holds the first
tick to 4 seconds and later ticks to 10), and that how long the sounds take to start on a slow device was never
measured. A visitor on a slow phone ticks the box and hears nothing for five seconds or more; on the runner it fails
the suite, and `main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Find where the time goes** between the tick and the first sample that is not 0, step by step: what the page does
   on the tick (`startPlaying`, the readings for the voices, which are read only after the tick today, near
   `web/app.js` line 565), the worker's start and first block, the player, any warm-up or fade-in the design asks for
   (the test wants the first sample after more than 1 second: say why). Measure it in the test browser at rest and
   under load (as HK-17 did, for example with the CPU held busy), and say what each step takes.
2. **Mend the cause in the page if the cause is the page's**, so that the first sound comes sooner on a slow device:
   for example, the readings read when the room starts to be heard (before the tick) where the profile can play a
   voice, or the first block made before the readings are in and the voices joined when they are. The design's own
   wait (if there is one) is kept. Nothing may play before the tick, and nothing the microphone hears may reach the
   speakers (AU-20, AU-21: the graph's checks stay as they are).
3. **The test says where the time went when it fails:** its message gives the time of each step you found, so that a
   later failure needs no new order to read it.
4. **The bound stays at 4 seconds for the first tick** unless step 1 shows that 4 seconds cannot be held on the runner
   by a page that is right. Then say why, with the figures, and set the bound from them; the main session reads that
   reason before it merges.

## Checks

1. The cause shown: the steps' times at rest and under load, before and after your change.
2. If the page changed: a test that fails without the change (for example, the readings asked for before the tick
   when the profile can play a voice, and not asked for when it cannot). Break check: take the change back; the test
   fails. Paste the line.
3. `web/tests/live-sound.test.mjs` and `web/tests/hear-room.test.mjs` pass at rest and under load, three runs each.
4. Nothing plays before the tick, and every way out still stops the sound within 0.1 seconds (the test's own clauses,
   unchanged).
5. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/app.js` (the start of the page's own sounds in headphones and the readings), `web/lib/sound/` if the cause is
there, `web/tests/live-sound.test.mjs`, `docs/TESTS.md` (its row) and the report. No change to any profile, effect or
sound's level, and no bound loosened without item 4's reason. No personal details, session identifiers or model names
in any file. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
