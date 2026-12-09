# WB-57: a save's look at an untagged track's colour listens to Stop and cannot hang

> **Status 2026-12-08:** written by the main session at 23:09, from the gap it left open when it merged WB-55 round 2
> (`docs/LOG.md`, 2026-12-08, 18:34); read and rewritten at 23:12 from the reader's findings; built on `wb-57` (0ab2909), CI passed (run 48186362413), merged into the session branch at 23:50 (f47f606).
> **2026-12-08:** for a builder. Page only. Page tests, one round. A short report: `docs/reports/WB-57.md`.

## Why

A save of a video whose track does not say its colour matrix decodes the track's first frame twice, once with each
colour, and keeps the one nearer what a `<video>` of the file shows (`pickColour`, `web/lib/save-video.js` line 972, called
from `decodable` at line 1013; WB-55 round 2). Each decode is `decodedFirst` (line 935). Every other wait of the save's
decoder ends on Stop and on `QUIET` (10 seconds, line 835). `decodedFirst` does not:

- it is not handed the save's `signal`, so Stop does nothing while it runs, neither in its `taken()` waits (lines 948 to
  951), nor in `await frameBytes`, nor in its flush;
- its `await decoder.flush()` (line 957) has no bound, so a decoder that never settles its flush holds the save there for
  good, with the panel saying it is saving. And `pickColour` then tries the second colour the same way.

It runs once at the start of a save, while the tab is in front, and no device is known to hang there. The fault is in
the code all the same, and the save is the one thing a visitor waits on.

## What to build

1. **Stop.** `decodedFirst(file, track, config, time, size, signal = null)` takes the save's signal as a new last
   parameter. It returns null at once if the signal is already aborted at entry and at each turn of its feed loop. One
   abort listener, added once and removed in `finally`, closes the decoder and settles a promise that is raced with each
   `taken()` wait, with each `frameBytes` read and with the flush. `pickColour` passes its `signal` on and checks
   `signal?.aborted` before each of its two tries, so that no second decoder is made after Stop. The save then ends as
   Stop ends it today: `decodable` returns null and line 1482 rejects with `Stopped`, the same rejection as every other
   Stop. Say so in the report.
2. **The flush bounded.** The flush is raced with one `QUIET` timer, cleared when the flush settles. A flush that has not
   settled in `QUIET` ends the look at once: `decodedFirst` tells `pickColour` it hung (a distinct value, or a throw of its
   own kind; your choice, say which), and `pickColour` returns `{ colour: null, distances: null }` without the second try.
   A decoder that hung once will not answer the second. The save then falls back to a played save, as it does when the
   look cannot choose. A flush that rejects stays as now: null for that colour, then the second try. The bound is a flat
   timer, as the decode loop's waits are; a long, honest flush that passes 10 seconds gives a played save, which is
   accepted.
3. **Nothing else changes.** A decoder that answers is read as today, and the colour chosen is the same.

## Checks

In `web/tests/save-decoded.test.mjs`. Every new test is given `{ timeout: 60000 }` through `pageTest`'s option (line 54;
the default is 300000), so that a hang fails in a minute.

The clip: a new untagged clip (no `-colorspace` flags, as check 3's `untagged-120.mp4` is made) of a few frames with no
B-frames (`-bf 0`) or of one frame, so that `decodedFirst` must call its flush. Say which, and how many frames.

The hang: the existing `flushHangs` init script (line 274), which hangs every flush on `VideoDecoder.prototype`. Hanging
every flush is enough: on an untagged clip the look runs before the save's main decoder is made, and when the look gives
`colour: null` the save goes to the played reader, so the main decoder is never made. Add a count of flush calls to it
(`window.flushCalls`), or combine it with a counter in one init script (`pageTest` takes one `init`).

1. **A flush that never settles.** `saveIn` with the default reader (`'auto'`; `reader: 'decoded'` throws "cannot decode"
   at line 1483 instead of falling back). Assert that the look called flush at least once. The save ends as a played save,
   its file has the clip's frame count and its frames' times match `msOf`. The time of the look, read by the init script
   (the `performance.now()` when the look ends, for example at the played reader's first `requestVideoFrameCallback`, or
   by a mark you add; say which), is under `QUIET` plus `LOOK_WAIT` plus 3 seconds (18 seconds). Give the time measured.
2. **Stop during the look.** The same hanging flush, with a count of decoders made and closed in the same init script (a
   subclass of `window.VideoDecoder`, as `countFrames` and `errorAtTenth` are, counting constructions, and `close()` calls
   through a wrapper). `stopAfter: 3000`, as the existing Stop tests do (lines 298 to 306): the save rejects with
   `Stopped`, `stopped` under 2000 ms, and every decoder made was closed.
3. **A decoder that answers** chooses the same colour as before on WB-55's untagged clips (their tests pass unchanged).
4. **Breaks.** (a) The bound on the flush taken out: check 1 fails at its 60 second timeout. (b) The signal not passed
   from `pickColour` to `decodedFirst`: check 2 fails (Stop seen only after the look ends, at about 10 seconds or more).
   (c) The second try made after a hang: check 1 fails on its bound. Restore each and say what failed and how it read.
5. Every test of `save-decoded.test.mjs`, `save-video.test.mjs`, `save-hidden.test.mjs` and `save-panel.test.mjs` passes.

## Bounds

`web/lib/save-video.js` (`decodedFirst`, `pickColour` and the line in `decodable` that calls `pickColour`),
`web/tests/save-decoded.test.mjs` (new tests and init scripts, and the flush count added to `flushHangs`), the clip maker
the file already uses if the new clip needs one, the row of `docs/TESTS.md` for `save-decoded.test.mjs` (line 109; append
the new checks to its end), a clause in `web/README.md` lines 1007 to 1009 ("The decoder's waits end at once on Stop, and
10 seconds with no output...") saying the look's decoder now does the same, and the report. The main session keeps
`docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run `npm test` for the touched test files and the quick Python
tests before each commit, push to `wb-57`, and read the CI run on your head.
