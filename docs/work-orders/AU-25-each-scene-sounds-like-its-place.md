# AU-25: each scene sounds like its place

> **Status 2026-12-24:** written, read against the code and mended from what the reader measured, not started.

**Branch:** `au-25`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

Every visit opens on the burnt hillside, and what is heard there is ten seconds of soft noise with five low knocks
(`web/lib/sound/room.js`). The moss path and the bedroom have the same sound. Nothing in it rings, sings or moves, so an echo has
nothing to repeat, a wavering pitch has nothing to bend, and psilocybin and LSD barely change it (LSD 0.7 dB a third of an octave
at 1, against 1.7 on a real forest clip, measured on 2026-12-23). The first sound of every visit should be a place.

The sound is made in code. The hillside's own video has real calls under the same free licence, but between them it is silent, so
alone it would not sound like a hillside, and a new recorded file would need a new exception to the rules. The calls are shaped on
the real ones instead (measured on 2026-12-23 by the main session, by spectrogram, on the first 30 seconds of the clip that
`web/scenes/SOURCES.md` names for the hillside).

The picture of some profiles follows the sound: psilocybin, LSD and DMT will answer each call with a small swell, and DMT with a
little more light. That is wanted.

## Files

May touch: a new `web/lib/sound/scenes.js`, `web/lib/test-clip.js` (`makeSound` and its comments), `web/app.js` (only the words
"the test video's quiet room", one line shown after a save and one comment), `web/lib/sound/player.js` (only the words "quiet room" in
its comments), a new `web/tests/sound-scenes.test.mjs`, `web/tests/sound-page.test.mjs`, `docs/page/sound.md`, `docs/page/test-video.md`,
`docs/page/tests.md`, `web/README.md` (its table of `lib/` and the count above it), a small script in `tools/` for "Measure" with its line in
`tools/README.md`, `docs/reports/AU-25.md` and `docs/reports/AU-25/`.

May not touch: `web/lib/sound/room.js` (other tests use it as their input), any profile, any effect, the guard, the rating page. AU-24 is
being built at the same time and edits the machinery of `player.js`, `worker.js` and `app.js`: keep to the words.

## Do

1. `sceneSound(place, rate, seconds, channels)` in `web/lib/sound/scenes.js`, for `hillside`, `moss` and `room`. Every number comes from
   the whole-number hash (`web/lib/hash.js`), as in `room.js`, so it is the same on every run. `TestClip.makeSound` uses the clip's place.
   The page makes it on its main thread, on opening and on each change of place: a scene takes at most 1.5 times what `room()` takes, on
   the same machine, and is kept once made. The module exports the list of its calls and other single sounds (when, where, how loud,
   what pitch), which the tests read.
2. **The hillside.** Wind in dry grass: two or three bands of noise between about 150 and 1,200 Hz whose loudness and height rise and
   fall slowly and not together, the two channels largely independent, and over them the rustle of the grass, noise up to about
   8,000 Hz that comes with the gusts, so that the top of the spectrum is not empty. One gust in the ten seconds. Calls: three, at about
   2.0, 5.1 and 8.3 seconds, each at its own place between the ears and at its own distance. The real ones last 0.15 to 0.25 seconds near
   2,300 Hz, start with a quick rise of about 150 Hz and a slight fall, waver a little, and have a faint second part near 1,700 Hz.
   Made to match, with the last one farther and duller. No two calls are the same. They stand 20 dB or more over the wind between 2.0 and
   2.6 kHz, and only 3 to 8 dB over the whole of it.
3. **The moss path.** Under trees and close: a soft bed of leaves (noise above about 1,500 Hz that comes in small flurries), a thin
   run of water at one side (many short, falling tones of 400 to 1,400 Hz, not a tap), one small bird, farther than the hillside's
   and two notes long.
4. **The bedroom.** A mantel clock at one side (one tick a second at 0.5, 1.5 and so on, two sorts in turn, dry, 1 to 3 kHz), the hum of a
   house (50 to 180 Hz, very low), a soft air of the room up to a few thousand hertz, one creak of a floorboard, and a car that goes by
   outside once, dull.
5. **The loop.** Ten seconds that meet their own beginning without a click, a step in level or a gap: noise is crossfaded into its
   own start by a function of its own, and slow movements have whole periods in the ten seconds. No single sound falls within 0.1
   second of the join.
6. **How loud.** The whole keeps `room.js`'s level (-40 dB of full scale) and no sample passes 0.25. The page levels the sound before the
   effects, and a few loud calls over faint wind would come out 9 dB louder than anything a first visitor hears today (a reader's trial). So
   the loudest 0.4 seconds of each scene, after `level` of `guard.js`, is no more than 3 dB over the room's after the same. The calls are
   not startling: their attack takes at least 15 milliseconds.

## Measure

With `renderSound` in node, on ten seconds of each scene and of today's room, levelled by `level` of `guard.js`, for all five drafts at 0.5
and 1 (the deliriant draft needs `recordings`, and the drafts are read with the page's prototypes): how much the profile changes the sound.
Give it as the mean difference in dB by third of an octave from 50 to 12,000 Hz and by 0.1 second, over all channels, after both are set
to one RMS, over cells within 50 dB of the input's loudest. No ratio is required: in a reader's trial with a rough hillside LSD changed
it 1.5 to 2 times as much as the room, psilocybin 1.1 to 1.5 and ketamine about the same.

## Done when

- `node --test web/tests/sound-scenes.test.mjs` holds: the three scenes differ from one another; the same samples twice; the level, the
  largest sample, and the loudest 0.4 seconds after levelling; the calls' times, attack, first and highest pitch and level in their band,
  no two alike; each scene at 44,100 and 48,000 a second; intensity 0 gives the scene itself. The loop's function is tested by itself on a
  steady tone and a steady noise, and fails when the crossfade is taken out; the slow movements have the same value at 0 and at 10 seconds.
- `web/tests/sound-page.test.mjs`, "the test video plays its quiet room", now compares with `sceneSound` for the moss, and has a case on the
  hillside. Its bound on the levelling gain stays if it holds, and the report says so if it cannot.
- A spectrogram of each scene and a close one of a single call (1 to 3 kHz, 0.5 seconds) are saved under `docs/reports/AU-25/` as small JPEGs and
  were looked at. The call looks like the description in step 2.
- Frames of psilocybin, LSD and DMT at 1 on the hillside, just before the first call and in it, were looked at, and the change is a swell and
  not a jump.
- `node --test web/tests/sound-page.test.mjs web/tests/test-clip-page.test.mjs web/tests/opening.test.mjs web/tests/places.test.mjs` and the
  quick Python tests of `CLAUDE.md` pass, and the branch's CI run is green. No sound file is committed.

## Report

`docs/reports/AU-25.md` with the table of "Measure", the spectrograms and the figures each scene is made with. You cannot hear it, and
nor can the main session: say so, and say which figures are guesses. The owner listens after it lands.
