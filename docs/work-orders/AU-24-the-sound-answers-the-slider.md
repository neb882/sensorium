# AU-24: the sound answers the slider

> **Status 2026-12-24:** written, not yet read against the code.

**Branch:** `au-24`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

A visitor who presses a profile or moves the slider sees the picture change at once and hears the old sound go on. Measured on
2026-12-23 in node, on a shared machine, 30 seconds of sound at 1 took 7.4 seconds to make for LSD, 8.3 for psilocybin, 9.0 for
ketamine and 7.0 for DMT. `tinnitus` alone took 6.0, 4.4, 6.1 and 2.8 of those. A second fault adds to it: a change made while a
track is being made waits for that track to be finished, though nobody will hear it. Two small sound faults go with these, since
they are in the same files.

## Files

May touch: `web/lib/sound/tinnitus.js`, `web/lib/sound/render.js`, `web/lib/sound/worker.js`, `web/lib/sound/player.js`, a new
`web/lib/sound/audio-session.js`, `web/lib/camera.js` and `web/app.js` (only where the microphone's box starts and stops, step 3),
`web/profiles/deliriants-draft.json` (step 4), `web/tests/sound*.test.mjs`, `web/tests/live-sound.test.mjs`,
`web/tests/draft-deliriants.test.mjs`, `docs/page/sound.md`, `docs/page/camera.md`, `docs/SOUND.md`, `web/README.md` (its table of
`lib/`).

May not touch: the guard, any other profile, the Python.

## Do

1. **The drone's harmonics by recurrence.** The inner loop of `web/lib/sound/tinnitus.js` works out a sine and a cosine for every
   harmonic of every sample. Work out the first of each and step to the next with `s[k] = 2 cos(p) s[k-1] - s[k-2]`, and the same
   for the cosines of `q`. In a benchmark this took 0.29 seconds where the loop took 3.1, and differed by at most 1.6e-11. The
   weights and the energy are the same numbers as now. The live stream (`stream.js`) uses the same `maker` and gains too.
2. **An outdated track is dropped.** `renderSound` stays a plain function with the same answer. The worker works through the same
   steps one entry of the list at a time, and lets its messages in between two entries. When the settings have changed, the page
   tells the worker, which gives up the track it is on and says so, and `made` keeps what it held. The page then asks for the new
   one. A dropped track is never brought in and never counted in `serial`.
3. **An iPhone on silent.** Web Audio follows an iPhone's ring switch, so a visitor whose phone is on silent hears nothing and is
   not told why. Where `navigator.audioSession` exists, set its `type` to `playback` when sound is about to start after a press,
   and not when the page loads (it stops other apps' sound). While the microphone's box is ticked it is `play-and-record`, and
   it goes back when the box is unticked or the camera stops. If setting it throws, the page goes on as before. It helps from iOS 17 on
   (WebKit bug 237322). Write "not tried on a phone" beside it.
4. **The deliriant draft's first room keeps its level.** Its first `auditory-distortion` has no `keep`, so the muffled scene drops by
   about 7 dB at 1 as the room comes in (measured on 2026-12-23: -32.2 to -39.4 dB on a room clip). Give it `keep` 1 at every
   intensity. The muffling and the quieting stay as they are.

## Measure

For each draft, 30 seconds at 1 and at 0.5: the milliseconds the worker says (`took`), before and after, on the same machine and
three runs each. The longest single entry, since that is how long a change can still wait. For the deliriant draft, the level at
0.3, 0.5, 0.7 and 1 before and after, on a room sound, and the guard's gain.

## Done when

- The drone alone, with each of `hum`, `beat` and `edge` changing over the clip, is within 1e-9 of the old loop's (keep the old loop
  in the test), and every test that holds the page's sound to the Python's within 1e-6 passes with its bound unchanged.
- LSD's track for 30 seconds takes less than half of what it took before, on the same machine.
- A test changes the intensity three times while a track is being made: one track comes in, it is the last one's, and no more than
  one entry's work was finished after the change. The test fails when the drop is taken out.
- A test with a stand-in `navigator.audioSession` finds the type unset after the page has loaded, `playback` after the press that starts
  sound, `play-and-record` with the box ticked and `playback` after it. The page works the same with no `audioSession`, and with one
  that throws.
- The deliriant draft at 1 is no more than 2 dB under what it was at 0.4 of the slider where only the first room makes the
  difference, and every guard test passes.
- `node --test web/tests/sound.test.mjs web/tests/sound-page.test.mjs web/tests/live-sound.test.mjs web/tests/draft-deliriants.test.mjs`
  and the quick Python tests of `CLAUDE.md` pass, and the branch's CI run is green.

## Report

The two tables of "Measure", what each new test does when the code it covers is broken, and what nobody has heard. `docs/page/sound.md`
gives 0.8 and 4.2 seconds for a 60-second clip, which is out of date: put the new figures there, with the machine they are from.
