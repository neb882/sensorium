# AU-24: the sound answers the slider

> **Status 2026-12-24:** written, read against the code and mended from what the reader found, not started.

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
`lib/`), `docs/reports/AU-24.md`.

May not touch: the guard, any other profile, the Python.

## Do

1. **The drone's harmonics by recurrence.** The inner loop of `web/lib/sound/tinnitus.js` works out a sine and a cosine for every
   harmonic of every sample. Work out the first of each and step to the next with `s[k] = 2 cos(p) s[k-1] - s[k-2]`, and the same
   for the cosines of `q`. In a benchmark this took 0.29 seconds where the loop took 3.1, and differed by at most 1.6e-11. The
   weights and the energy are the same numbers as now, worked out again only when `hum`, `beat` or `edge` changes. The live stream
   (`stream.js`) uses the same `maker` and gains too.
2. **An outdated track is dropped.** `renderSound` stays a plain function with the same answer. The worker works through the same
   steps one entry of the list at a time, and lets its messages in between two entries.
   - When the settings have changed, the page tells the worker to drop a render, and names the one it means, so that a late word never
     stops the next one. The worker gives that render up and answers that it was dropped, with how many entries it had finished.
     `made` and `serial` keep what they held. A dropped answer is never put in the page's `made` and never brought in.
   - `remake` reads the settings and then waits for the level, the microphone's sound and the voices. It looks at `again` once more just
     before it posts `render`.
   - `set` tells the worker on its early return as well (a profile with no sound chosen during the first render).
   - `load` and `level` give up a render under way before they are handled, since a new video can now arrive in the middle of one. The old render
     must not write over the new clip's `made`, and `remake` goes on for the new clip: today it leaves there without looking at
     `again`, and the new video would play with its own sound unchanged.
   - A change of levelling stays `whole` until a track has come in. Without that, the next track would be crossfaded from one at
     another level, which `bringIn` forbids (AU-16).
3. **An iPhone on silent.** Web Audio follows an iPhone's ring switch, so a visitor whose phone is on silent hears nothing and is
   not told why. Where `navigator.audioSession` exists, set its `type` to `playback` in `SoundPlayer.resume()`, and only where
   `navigator.userActivation?.isActive`: `resume` also runs with no press, on a later visit and from timers, and setting it stops other
   apps' sound. It is `play-and-record` from just before `new Microphone()` until the box is unticked or the camera stops, and goes back to
   `playback` only if this module had set it: `stopHearing()` runs on every `show()`, the first one included. While it is
   `play-and-record`, a `playback` is ignored. If setting it throws, the page goes on as before. It helps from iOS 17 on (WebKit bug
   237322). Write "not tried on a phone" beside it.
4. **The deliriant draft's first room keeps its level.** Its first `auditory-distortion` has no `keep`, so the muffled scene drops by
   about 7 dB at 1 as the room comes in. Give it `keep` 1 at every intensity. The muffling and the quieting stay as they are. The whole draft
   gets about 3.6 dB louder at 1 on a levelled room and stays under the guard (a reader's measurement).
5. **The hashes on record.** `web/tests/sound-places.test.mjs` holds a hash of every draft's sound (`BEFORE`), and steps 1 and 4 move them.
   Before writing them again, show in the report that with the old loop and the old draft put back they still pass, step 2 included.
   Then write them, and say in the file's comment and in the commit that only the recurrence and `keep` moved them.

## Measure

For each draft, 30 seconds at 1 and at 0.5: the milliseconds the worker says (`took`), before and after, on the same machine and
three runs each. The longest single entry, since that is how long a change can still wait (about 3 seconds for psilocybin's
`auditory-distortion`, by the reader's trial: say what makes it slow, and mend it only if that is a few lines with the same numbers). For the
deliriant draft, the level at 0.3, 0.5, 0.7 and 1 before and after, on a room sound, and the guard's gain.

## Done when

- The drone alone, with each of `hum`, `beat` and `edge` changing over the clip, is within 1e-9 of the old loop's (keep the old loop
  in the test), and every test that holds the page's sound to the Python's within 1e-6 passes with its bound unchanged.
- LSD's track for 30 seconds takes at most half of what it took before, on the same machine, as the middle of three runs.
- A test of the worker alone (stub `self`, import `worker.js`, wrap the entries of `MODULES`): a render that is told to drop after its first
  entry answers that it was dropped with at most one more entry finished, `serial` has not moved, and the next render is not dropped.
- A test through the page changes the intensity while a track is being made, more than 100 ms apart from the change before
  (`updateSound` waits that long): the track that comes in is the last one's and `serial` has risen by exactly 1. It fails when the drop
  is taken out.
- A test chooses another video while a track is being made, and the new video gets its track. A test changes the levelling and then the
  intensity while a track is being made, and the next track comes in whole.
- A test with a stand-in `navigator.audioSession`, with sound held back as `holdSoundBack` in `web/tests/opening.test.mjs` does and the page open on
  the test video, finds the type unset after the page has loaded, `playback` after the press that starts sound, `play-and-record`
  with the box ticked and `playback` after it. The page works the same with no `audioSession`, and with one that throws.
- In `web/tests/draft-deliriants.test.mjs`: at 1, on the test video's room, the draft's list cut to `auditory-suppression` and the first
  `auditory-distortion` is no more than 2 dB under `auditory-suppression` alone. Today it is 7.2 under. Every guard test passes.
- `node --test web/tests/sound.test.mjs web/tests/sound-page.test.mjs web/tests/sound-places.test.mjs web/tests/live-sound.test.mjs
  web/tests/draft-deliriants.test.mjs` and the quick Python tests of `CLAUDE.md` pass, and the branch's CI run is green.

## Report

`docs/reports/AU-24.md`: the two tables of "Measure", what each new test does when the code it covers is broken, and what nobody has heard. `docs/page/sound.md`
gives 0.8 and 4.2 seconds for a 60-second clip, which is out of date: put the new figures there, with the machine they are from.
