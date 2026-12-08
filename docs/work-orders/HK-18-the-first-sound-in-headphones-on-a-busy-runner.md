# HK-18: the first sound in headphones, late on a busy runner

> **Status 2026-12-08:** written by the main session after CI run 48065792795 failed on the session branch (a5feac7); read by a reader (seven findings, written in below: the first sample is timed on the main thread, the readings do not gate it, the designed wait, a restart the message cannot show, the Bounds); a builder started on `hk-18` at 13:39. Built on `hk-18` (35396a6, report 3d87ac1) and merged into the session branch at 15:11: the first sound is timed by the audio clock, the start's steps are recorded, the readings go once a stream; CI's 5.07 s was not reproduced.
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
(the camera's flip). The same test passed on main and on both branches before. CI's runner once took 7.5 seconds for a
third tick (the test holds the first tick to 4 seconds and later ticks to 10), and how long the sounds take to start on
a slow device was never measured. `main` takes only a commit whose whole suite passed. A failure is mended, never run
again.

## What the reader found (to start from, not to take on trust)

1. **The first sample is timed on the main thread.** The player posts `{ first: currentTime }`, the audio clock's time
   of its first sample that is not 0 (`web/lib/sound/play-worklet.js` near line 118). `web/lib/camera.js` near line 393
   ignores that value and takes `(performance.now() - ticked) / 1000` when the message arrives. The message waits
   behind whatever the main thread is doing: on CI, the deliriant draft drawn in software, and the readings' decode
   and copies. The sound may have started well before the page noticed. HK-17 moved the sibling `silentAfter` to the
   audio clock for the same reason.
2. **The readings do not gate the first sample.** `sendReadings` runs after `play()` resolves (`web/app.js` near lines
   551 to 579), and a stream with no readings leaves every phrase out and carries on with its other sounds. A node run
   of the deliriant draft's stream with no readings gave its first sample that is not 0 at the stream's second 1.00002.
   What the readings can change is the load in the first seconds: `readVoices` (fetch, `decodeAudioData`), four copies
   of 720,000 samples each, and a structured clone to the worker. `updateStream()` also calls `sendReadings`
   (`app.js` near line 596) and posts about 11 MB to the worker on every change of settings.
3. **There is a designed wait of about 1.7 seconds.** After the tick the stream's first second is zeros
   (`HEARD_FIRST` 1.0, `web/lib/sound/stream.js` near line 43), the made sound fades in over `FADE_IN` 2.0, the first
   sample is released once the room is heard 82 blocks on (`DELAY`, about 0.41 s), and the player waits `PREBUFFER`
   0.25 s (`play-worklet.js` line 14). `docs/TESTS.md` says "about 1.7 measured". This is why the test wants more than
   1 second. Nothing before about 1.7 seconds is to be hunted for; everything after it is the start (the play worklet's
   `addModule`, the stream worker's load and first `fresh(0)`, `context.resume()`) or the main thread's lag.
4. **A restart adds a second or more.** If a measure reaches the worker more than `BEHIND` (1.0 s) late, the stream is
   dropped and started afresh (`stream.js` near lines 497 to 507), with its own second of zeros. The first assertion's
   message prints only `first`; `playing.restarts` and `playing.longest` appear only in the third tick's message.

## What to do

1. **Find where the time goes**, step by step, at rest and under load: the tick; `addModule` of the play worklet; the
   stream worker's load and `ready`; `context.resume()`; the first room block; the first release; the first sample that
   is not 0 by the audio clock; and the moment the main thread hears of it. You may take the steps' times in the test's
   own init script (it already wraps `Worker.prototype.postMessage`, `live-sound.test.mjs` near line 655) or add them
   to `cameraState().playing`. Under load means a CPU-bound process beside the browser (for example, node busy loops
   on all but one core), since HK-17 found that test files run beside it did not show its failures. Say what each step
   takes.
2. **Time the first sample by the audio clock** if finding 1 holds: the audio clock's time at the tick (or the first
   moment the context runs after it), subtracted from the player's own `first`. This is what a listener hears. It is
   not a loosening, since a page that plays on time but is told late plays on time.
3. **Mend any cause that is the page's**, so that the sound starts sooner on a slow device: for example, `sendReadings`
   sends the readings once and not on every change of settings, or the readings are read before the tick. If you move
   the read before the tick, gate it on an `auditory-hallucination` entry that the stream plays (`madeEntries`), not
   on `usesRecorded`, which is also true for `auditory-misinterpretation`, which the stream does not play; and keep
   `web/tests/sound-recorded-page.test.mjs`'s rule that no reading is asked for until a profile can play one. Nothing
   may play before the tick, and nothing the microphone hears may reach the speakers (AU-20, AU-21: the graph's checks
   stay as they are).
4. **The test says where the time went when it fails:** the first tick's message gives each step's time,
   `playing.restarts` and `playing.longest`, so that a later failure needs no new order to read it.
5. **The bound stays at 4 seconds for the first tick** unless step 1 shows that a right page, timed by the audio clock,
   cannot hold it on the runner. Then say why, with the figures, and set the bound from them; the main session reads
   that reason before it merges.

## Checks

1. The cause shown: each step's time at rest and under load, before and after your change, by the audio clock and by
   the main thread.
2. For each change to the page: a test that fails without it (for example, the readings posted to the worker once
   over several changes of settings; or, if the read moves, the readings asked for before the tick for a profile whose
   stream plays a voice and not for one that only misreads, counting `/sounds/voices/*.flac` requests as
   `sound-recorded-page.test.mjs` near line 84 does). Break check: take the change back; the test fails. Paste the line.
3. `web/tests/live-sound.test.mjs` passes at rest and under load, three runs each; `web/tests/hear-room.test.mjs` and
   `web/tests/sound-recorded-page.test.mjs` pass once each if `camera.js` or the readings changed.
4. Nothing plays before the tick, and every way out still stops the sound within 0.1 seconds (the test's own clauses,
   unchanged).
5. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/app.js` (the start of the page's own sounds in headphones and the readings), `web/lib/camera.js` (`Microphone`'s
`play` and what `cameraState().playing` holds), `web/lib/sound/` if a cause is there, `web/tests/live-sound.test.mjs`,
`web/tests/sound-recorded-page.test.mjs` if the read moves, `docs/TESTS.md` (their rows), `web/README.md` (its lines on
the page's own sounds in headphones, if what they say changes) and the report. No change to any profile, effect or
sound's level, and no bound loosened without item 5's reason. No personal details, session identifiers or model names
in any file. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
