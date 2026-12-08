# WB-57: a save's look at an untagged track's colour listens to Stop and cannot hang

> **Status 2026-12-08:** written by the main session at 23:09, from the gap it left open when it merged WB-55 round 2
> (`docs/LOG.md`, 2026-12-08, 18:34).
> **2026-12-08:** for a builder. Page only. Page tests, one round. A short report: `docs/reports/WB-57.md`.

## Why

A save of a video whose track does not say its colour matrix decodes the track's first frame twice, once with each
colour, and keeps the one nearer what a `<video>` of the file shows (`pickColour`, `web/lib/save-video.js` line 972, WB-55
round 2). The decode is `decodedFirst` (line 935). Every other wait of the save's decoder ends on Stop and on `QUIET`
(10 seconds with no output and no dequeue, line 835). `decodedFirst` does not:

- it is not handed the save's `signal`, so Stop does nothing while it runs;
- its `await decoder.flush()` (line 957) has no bound, so a decoder that never settles its flush holds the save there for
  good, with the panel saying it is saving.

It runs once at the start of a save, while the tab is in front, and no device is known to hang there. The fault is in
the code all the same, and the save is the one thing a visitor waits on.

## What to build

1. `decodedFirst` takes the save's `signal`. Stop during it closes the decoder and returns null at once, and the save
   then ends as Stop ends it today (say how it ends, and that it is the same as Stop at any other time).
2. Its flush is bounded by `QUIET`, as its decode loop's waits are: a flush that has not settled in `QUIET` returns null,
   and the save falls back to a played save as it does when the look cannot choose (`pickColour` gives `colour: null`).
   Use one timer, cleared when the flush settles.
3. Nothing else changes: a decoder that answers is read as today, and the colour chosen is the same.

## Checks

In `web/tests/save-decoded.test.mjs`, beside its other init scripts that stand in for the decoder (`errorAtTenth`,
`flushRejects`, lines 229 onward), with a clip whose track has no colour tags (as WB-55's tests make one):

1. **A flush that never settles.** An init script whose `VideoDecoder.flush` returns a promise that never settles, only
   while `pickColour` decodes (say how the script tells its calls apart, or make every flush hang and say why that is
   enough). The save ends as a played save, its file is whole, and the time from the save's start to the fallback is under
   `QUIET` plus 5 seconds. Give the time measured.
2. **Stop during the look.** The same hanging flush, Stop pressed while `pickColour` waits on it: the save ends within 2
   seconds of the press, as a Stop ends it elsewhere, and no decoder is left open (count the decoders made and closed in
   the init script).
3. **A decoder that answers** chooses the same colour as before on WB-55's untagged clips (their tests pass unchanged).
4. **Breaks.** (a) The bound on the flush taken out: check 1 fails (by the test's own timeout, which must be under the
   test file's whole timeout; say what it is). (b) The signal not handed on: check 2 fails. Restore each and say what
   failed.
5. Every test of `save-decoded.test.mjs`, `save-video.test.mjs`, `save-hidden.test.mjs` and `save-panel.test.mjs` passes.

## Bounds

`web/lib/save-video.js` (`decodedFirst` and `pickColour`, and the line that calls `pickColour`), `web/tests/save-decoded.test.mjs`
(new tests and init scripts only), its row of `docs/TESTS.md`, one sentence in `web/README.md`'s section on saving if it
names this limit, and the report. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run
`npm test` for the touched test files and the quick Python tests before each commit, push to `wb-57`, and read the CI run
on your head.
