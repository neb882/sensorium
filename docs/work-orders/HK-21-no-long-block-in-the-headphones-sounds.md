# HK-21: no long block in the headphones' sounds

> **Status 2026-12-08:** written by the main session after CI run 48090744883 failed on `hk-20` (ba723ae) in `live-sound.test.mjs`; not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page's sound. One round. A short report: `docs/reports/HK-21.md`.

**Branch:** `hk-21`, from the commit this order is on.

## Why

The page plays the profile's made sounds in headphones over the room the microphone hears (AU-21). A worker makes them a
block at a time (`web/lib/sound/stream.js`, `take`), about 5 ms of sound a block, and the player plays each block about
0.4 seconds after it is made (`DELAY`). Where the made sound falls more than a second behind the room, the stream starts
afresh (`BEHIND`), and the listener hears a gap.

On CI's runner some blocks take far longer than 5 ms:

- the longest block of run 48083875305 (c505cbc) took 685 ms;
- one run before it took 845 ms, and its third tick's first sound came 7.5 seconds after the tick;
- in HK-18's runs on one shared core, blocks took 0.94 to 1.09 seconds and the stream started afresh. HK-18's builder
  put these blocks down to the voices' phrases (`docs/reports/HK-18.md`).

Elsewhere blocks take 5 to 20 ms. The voices make each phrase whole in one block: `ahead(until, 1)` (`stream.js:408`)
makes at most one phrase a block, and `recordedSound` (`web/lib/sound/auditory-hallucination.js:357`) cuts its grains, moves
its pitch, turns its rate, puts it through a wall (`wall`) and evens its level, all at once.

CI run 48090744883 on `hk-20`'s ba723ae, a branch made before HK-18 merged, failed in
`web/tests/live-sound.test.mjs:799`: the third tick's first sound was not heard within the wait of 10 seconds (`playRoom`,
line 792, called at line 870). Its bound is also 10 seconds, so the failure is the wait's and prints none of the figures that
HK-18 added to the message.

A phone is slower than the owner's computer. A block that takes a second there is a gap in the sound every time a phrase is
made. `main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Show where a long block's time goes.** Time each part of a block (each effect's `make`, the voices' `ahead`, and the
   parts of `recordedSound`) for the deliriant draft at 1 with the readings, at rest and with the worker's core shared, and
   say which parts take the long blocks. If it is not the voices' phrases, stop and report what it is.
2. **Spread the making over blocks.** A phrase is made a slice a block, ahead of when its samples are wanted (`AHEAD` gives a
   second), so that no block makes more than a bounded share of a phrase. A phrase still unmade when its samples are wanted is
   finished in that block, as today. The made sound is unchanged, sample for sample: the same phrases, the same samples, at
   the same places. Count the work in units that do not depend on the machine (for example the samples or the transform's
   points a slice handles), so that a test can hold the bound.
3. **The waits outlast the bounds.** In `live-sound.test.mjs` a tick's wait for its first sound is longer than the bound the
   test asserts, so that a slow tick fails on the assertion, with HK-18's steps in its message. No bound is loosened.

## Checks

1. The parts' times from step 1, at rest and under load, in the report.
2. **The same sound** (a node test): the deliriant draft's voices over at least 30 seconds of a room, made by the stream in
   slices and made whole as before, are equal sample for sample. Breaks: a slice that starts one sample late.
3. **No block makes much** (a node test): over the same run, the most work any one block does is under a bound you set from
   step 1, in the machine-free units. The most is printed. Breaks: `ahead` making a phrase whole again.
4. `live-sound.test.mjs`, `hear-room.test.mjs`, `sound-recorded-page.test.mjs` and `camera-flip.test.mjs` pass three times,
   at rest and with three busy loops. Say the longest block in each run.
5. The quick Python tests of CLAUDE.md, "Checks", pass, and the tests that compare the page's voices with the Python's (find
   them in `docs/TESTS.md`). Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed
   job again. Three Auto tests in `web/tests/draw-size.test.mjs` time out now and then in browser shard 2; HK-20 is mending
   them, and that failure is not yours.

## Bounds

`web/lib/sound/auditory-hallucination.js`, `web/lib/sound/stream.js`, another file under `web/lib/sound/` only if step 1
finds its part in the long blocks, `web/tests/live-sound.test.mjs`, a new node test under `web/tests/`, `docs/TESTS.md` (the
rows of the files changed or added), `web/README.md`'s lines on the made sound in headphones, and the report. The Python
is not changed: the made sound must stay as it is. No personal details, session identifiers or model names in any file.
`docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
