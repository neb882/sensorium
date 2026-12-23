# AU-25: each scene sounds like its place

> **Status 2026-12-24:** written, not yet read against the code.

**Branch:** `au-25`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

Every visit opens on the burnt hillside, and what is heard there is ten seconds of soft noise with five low knocks
(`web/lib/sound/room.js`). The moss path and the bedroom have the same sound. Nothing in it rings, sings or moves, so an echo has
nothing to repeat, a wavering pitch has nothing to bend, and psilocybin and LSD barely change it (LSD 0.7 dB a third of an octave
at 1, against 1.7 on a real forest clip, measured on 2026-12-23). The first sound of every visit should be a place.

The sound is made in code. The hillside's own video has real calls under the same free licence, but between them it is silent, so
alone it would not sound like a hillside, and a new recorded file would need a new exception to the rules. The calls are shaped on
the real ones instead.

## Files

May touch: a new `web/lib/sound/scenes.js`, `web/lib/test-clip.js` (`makeSound` and its comments), a new
`web/tests/sound-scenes.test.mjs`, `web/tests/sound-page.test.mjs`, any other page test that says the clip's sound is the room's,
`docs/page/sound.md`, `docs/page/test-video.md`, `docs/page/tests.md`, `web/README.md` (its table of `lib/`), `.github/workflows/` only if a
new test file must be named there.

May not touch: `web/lib/sound/room.js` (other tests use it as their input), any profile, any effect, the guard, the rating page.

## Do

1. `sceneSound(place, rate, seconds, channels)` in `web/lib/sound/scenes.js`, for `hillside`, `moss` and `room`. Every number comes from
   the whole-number hash (`web/lib/hash.js`), as in `room.js`, so it is the same on every run. `TestClip.makeSound` uses the clip's place.
2. **The hillside.** Wind: two or three bands of noise between about 150 and 1,200 Hz whose loudness and height rise and fall slowly
   and not together, wider than it is loud, with one gust in the ten seconds. Calls: three, at about 2.0, 5.1 and 8.3 seconds, each at
   its own place between the ears and at its own distance. The real ones last 0.15 to 0.25 seconds near 2,300 Hz, start with a quick
   rise of about 150 Hz and a slight fall, waver a little, have a faint second part near 1,700 Hz, and are 25 to 35 dB over their
   background. Made to match, with the last one farther and duller. No two calls are the same.
3. **The moss path.** Under trees and close: a soft bed of leaves (noise above about 1,500 Hz that comes in small flurries), a thin
   run of water at one side (many short, falling tones of 400 to 1,400 Hz, not a tap), one small bird, farther than the hillside's
   and two notes long.
4. **The bedroom.** A mantel clock at one side (one tick a second, two sorts in turn, dry, 1 to 3 kHz), the hum of a house (50 to
   180 Hz, very low), one creak of a floorboard, and a car that goes by outside once, dull.
5. **The loop.** Ten seconds that meet their own beginning without a click, a step in level or a gap: noise is crossfaded into its
   own start and slow movements have whole periods in the ten seconds. The clock's ticks are even across the join.
6. **How loud.** The whole keeps `room.js`'s level (-40 dB of full scale), so the guard's quiet caps still apply and nothing is louder
   than what a first visitor hears today. No sample passes 0.25. The calls are not startling: their attack takes at least 15
   milliseconds.

## Measure

With `renderSound` in node, on ten seconds of each scene and of today's room, for all five drafts at 0.5 and 1: how much the profile
changes the sound, as the mean over cells of 21 Hz by 0.1 second of the difference in dB after the two are set to one level, over
cells within 50 dB of the loudest. State the method in the report's table.

## Done when

- LSD, psilocybin and ketamine at 0.5 and 1 each change the hillside by at least 1.5 times what they change today's room by.
- `node --test web/tests/sound-scenes.test.mjs` holds: the three scenes differ from one another; the same samples twice; the level
  and the largest sample; the join (the step from the last sample to the first is no larger than the steps around it, and the level of the
  last and first 50 milliseconds is within 3 dB of their neighbours'); each scene at 44,100 and 48,000 a second; intensity 0 gives the
  scene itself.
- A spectrogram of each scene is saved under `docs/reports/AU-25/` as a small JPEG, and was looked at. The calls look like the
  description in step 2.
- `node --test web/tests/sound-page.test.mjs web/tests/test-clip-page.test.mjs web/tests/opening.test.mjs` and the quick Python tests of
  `CLAUDE.md` pass, and the branch's CI run is green.

## Report

`docs/reports/AU-25.md` with the table of "Measure", the spectrograms and the figures each scene is made with. You cannot hear it, and
nor can the main session: say so, and say which figures are guesses. The owner listens after it lands.
