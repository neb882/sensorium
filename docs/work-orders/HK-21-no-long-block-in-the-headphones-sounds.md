# HK-21: no long block in the headphones' sounds

> **Status 2026-12-08:** written by the main session after CI run 48090744883 failed on `hk-20` (ba723ae) in `live-sound.test.mjs`; read by a reader (eight findings, written in); a builder started on `hk-21` at 15:50; built (`docs/reports/HK-21.md`), with a second item from the main session (HK-18's busy-thread test judged from the context's start); CI passed on f91db15 (run 48109942937); merged into the session branch at 17:12; `main` after CI.
> **2026-12-08:** for a builder on the page's sound. One round. A short report: `docs/reports/HK-21.md`.

**Branch:** `hk-21`, from the commit this order is on.

## Why

The page plays the profile's made sounds in headphones over the room the microphone hears (AU-21). A worker makes them a
block at a time (`web/lib/sound/stream.js`, `take`): 240 samples at 48 kHz, 5 ms of sound a block. The player plays each
block 82 blocks (0.41 seconds) after it is made (`DELAY`). Where the made sound falls more than a second behind the room,
the stream starts afresh (`BEHIND`), and the listener hears a gap.

The voices make each phrase whole in one block. `ahead(until, 1)` (`stream.js:408`) makes at most one phrase a block, and
`recordedSound` (`web/lib/sound/auditory-hallucination.js:357`) cuts its grains, whispers it, turns its rate, puts it
through a wall and evens its level, all at once. The reader timed the deliriant draft's stream at rest on this machine:

- a whispered phrase takes 65 to 178 ms to make, nearly all of it in `whisper`;
- over 30 seconds the longest blocks were phrase makings: 177, 169 and 138 ms;
- the longest of the other made sounds were knocks 28.9 ms, tinnitus 14.1, static 13.7, heartbeat 3.4, and the voices'
  own `make` 1.2.

On CI's runner a block took 685 ms in run 48083875305 and 845 ms in an earlier run. In HK-18's runs on one shared core,
blocks of 0.94 to 1.09 seconds came with fresh starts. A phone is slower than the owner's computer. A whisper made in one
block there can make a gap in the sound.

What is not shown: that these blocks made CI's late first sounds. HK-18 put the growth under load on the worker's start.
In the browser the readings reach the worker 3 to 4.4 seconds after the first tick, so phrases taken before then are left
out. CI run 48090744883 on `hk-20`'s ba723ae, a branch made before HK-18 merged, failed in `web/tests/live-sound.test.mjs`
because the third tick's first sound was not heard within the wait of 10 seconds. That bound is also 10 seconds, so the
wait failed first and printed none of the figures HK-18 added to the message.

`main` takes only a commit whose whole suite passed. A failure is mended, never run again.

## What to do

1. **Show where the time goes.** Time each part of a block for the deliriant draft at 1, version 0, with the readings, in a
   scratch script that is not committed. The parts are each made sound's `make`, the voices' `ahead`, and the parts of
   `recordedSound`. Time them at rest and with the worker's core shared (`taskset -c 0` with a busy loop on core 0).
   - Say which parts take the long blocks.
   - From the figures of CI runs and HK-18's report, say whether a late first sound came with a fresh start (`restarts`)
     or a slow worker `ready` (HK-18's `steps`).
2. **Pace each phrase to its own start.** A phrase is made a slice a block.
   - Each block does the phrase's remaining work divided by the blocks left before its `start`, at least one unit, so that
     each phrase is done just in time. A phrase whose start is too near for that is finished whole in its block, as today.
   - Count the work in units that do not depend on the machine: whisper frames, plus the plain samples divided by a factor
     you state from step 1. Report the units against the milliseconds, so that the bound can be read as time. A slice's
     size never comes from a clock: renders are repeatable.
   - What can be sliced, as the reader found it:
     - `assemble` grain by grain;
     - `whisper` frame by frame, its frames added in order, `hiss` by range, once `assemble` is done;
     - the resample by range;
     - `wall` by range, its state (`s1`, `s2`) kept between slices;
     - `level` as a whole once every square is in, with one `npSum` at the end, since its pairwise sum depends on the
       length;
     - the divide and the edge in one pass.
   - Traps:
     - `one.made` stays `undefined` until the phrase is whole, or `make` hands out half a phrase.
     - `make` finishes a part-made phrase from its saved state, never from the start.
     - The recording is the one taken when the phrase began.
     - The `phrase` object is fixed where `turn` runs, as now.
   - The made sound is unchanged, sample for sample. Knocks, tinnitus and static stay as they are.
3. **The waits outlast the bounds.** In `live-sound.test.mjs`, `playRoom` takes the bound of its tick and waits that bound
   plus 10 seconds. The first sound is counted by the audio clock from the tick, and the page can hear of it seconds
   later. The call with no bound gets one, or the same wait. So a slow tick fails on the assertion, with HK-18's steps in
   its message. No bound is loosened. This is what makes CI's next failure readable; step 2 may not remove the failure
   itself.

## Checks

1. The parts' times and the units from step 1, at rest and with the core shared, in the report.
2. **The same sound** (a node test). The deliriant draft's voices, version 0, over at least 30 seconds of a made room. They
   are made by the same stream once with `ahead` pacing the phrases, and once with `ahead` not called, so that `make` makes
   each phrase whole. The two are equal sample for sample. The test asserts that at least one whisper and one murmur were
   made, so that it cannot pass on silence. Breaks: a slice that starts one frame or one sample late.
3. **No block makes much** (a node test, the same run). From the stream's second 1 on, the most work any one block does for
   the voices is under a bound you set from step 1, in the units. The most is printed. Blocks before second 1 are left out,
   since a phrase may start there with no time to spread it. Breaks: `ahead` making a phrase whole again.
4. **The browser tests.** `live-sound.test.mjs`, `hear-room.test.mjs`, `sound-recorded-page.test.mjs` and
   `camera-flip.test.mjs` pass three times at rest, and three times with three busy loops:
   `for i in 1 2 3; do (while :; do :; done) & done`, killed after. Give `live-sound`'s printed longest block in each run.
   Expect knocks, about 30 ms here, once the voices are paced.
5. **The rest.** `sound-recorded.test.mjs`, `sound-recorded-page.test.mjs` and `live-sound.test.mjs`'s "cut in place" test
   still pass. They compare the page's voices with the Python's and run `make` alone. The quick Python tests of CLAUDE.md,
   "Checks", pass. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.
   Three Auto tests in `web/tests/draw-size.test.mjs` time out now and then in browser shard 2. HK-20 is mending them, and
   that failure is not yours.

## Bounds

`web/lib/sound/auditory-hallucination.js`, `web/lib/sound/stream.js` (to read the voices' work a block into its record),
`web/tests/live-sound.test.mjs`, a new node test under `web/tests/`, `docs/TESTS.md` (the rows of the files changed or
added), `web/README.md`'s lines on the made sound in headphones, and the report. The Python is not changed, and the made
sound must stay as it is. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
