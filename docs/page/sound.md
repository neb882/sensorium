# The page: sound

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Sound

The page changes a chosen video's sound, and the test video's, when the profile has a `sound` list (WB-28). It is built to
the Python's `render_sound` (`sensorium/sound/render.py`) and nobody has rated what it makes: the owner has heard some of it (`docs/SOUND.md`). The five drafts in
`profiles/` have `sound` lists of their own, so their sound is heard on any video with sound and on the test video.

- **The camera.** The camera has no sound to change. In camera mode a box plays the profile's made sounds alone (`knocks`,
  `heartbeat`, `tinnitus`, `static` and the voices) in headphones, at levels that follow the room the microphone hears, under a
  guard of its own (AU-21, [camera.md](camera.md), "The camera"). Each of the five is cut in place (its `maker`), and a clip's `apply` calls it
  once over the whole clip.
- **What it plays.** Every sound effect of `sound-effects.json` (AU-06b): `auditory-suppression`, `auditory-distortion` in its
  four parts (a wavering pitch, a swept comb, echoes and a distant room, `lib/sound/auditory-distortion.js`, whose parts
  can follow the sound since AU-11: they fall back toward nothing over 30 ms when the sound changes or stops and build again,
  by the Python's envelope line for line, within 1e-6 in `tests/sound.test.mjs`), the voices of
  `auditory-hallucination`, every phrase cut from recorded readings (below, AU-12; none made in code since AU-18), `tinnitus` (a drone or buzz, a wavering whine and a crackle,
  `lib/sound/tinnitus.js`), `knocks` and `heartbeat` (AU-10, below), `auditory-misinterpretation` (AU-14, below), `auditory-enhancement`, `orbit` and `pulse` (AU-17, below), and `static` (AU-22, `lib/sound/static.js`: a band of noise, held or in bursts, which the DMT draft uses (the deliriant draft has it at 0); held within 1e-6 of the Python in `tests/sound.test.mjs`, measured at most 1.32e-14 on the lane's clips, 4.9e-16 over two clips of 30 seconds that hold bursts, and 9.9e-15 with a rise, the band moving within the clip). Each is the Python module's arithmetic, line for line, and each has its box. `static`'s band runs here one sample at a time; the Python works the same recurrence a block at a time.
  `auditory-suppression`'s `blinks` and `dip` (AU-13) dull and dip the sound while the picture's blinks close the view: the worker
  is handed the profile's picture effects and the picture's hand-set values, finds the `blinks` effect and lays its blinks from the
  seed the page gives the picture's blinks (`versionSeed` of its place), at the seconds of the course, which starts at the press (`start`,
  below), as the picture's do. It passes by the blinks the picture passes by (`held`). So the sound closes with the picture (`viewClosed` in
  `lib/sound/render.js`), over a video of any length (`tests/press-lids.test.mjs`). Moving a slider of the picture's blinks makes the track again. Every draft in
  `docs/drafts/` plays, its voices too, and none names `recorded`, which AU-18 removed. Measured largest difference from the Python's
  `render_sound` in `tests/sound.test.mjs`: 8e-15 for `tests/profiles/distortion.json`, 1e-16 for
  `tests/profiles/tinnitus.json`, 2e-14 for the psilocybin-20 draft and 6e-15 for dmt-21.
- **A sound that follows the places at the top** (AU-23, `docs/PROFILES.md`, "A sound that follows the places at the top").
  A sound parameter's `places` multiplies its value by a factor for the place the picture's `geometry` shows at the top and
  adds a part over each change. `lib/sound/render.js` works out the picture's own place schedule at the sound's control
  times (`placesAt`, with `placeAt` of `effects/geometry.js` and the seed the page gives that `geometry`, which
  `renderSound`'s `geometrySeed` can replace) and the factor at each (`placeFactor`). The DMT draft's tinnitus, pulse, room,
  muffling and static follow it (guessed; nobody has listened). Two limits:
  - The camera's sound does not follow the places yet: there a parameter with `places` takes its `wheel` factor at all
    times, eased in by the geometry's own `places` (`wheelFactor`, used by `lib/sound/stream.js`). The DMT draft's static
    and crackle at the top are 0 for the wheel, so they stay silent in the camera.
  - A sound slider's read-out shows the value before the place's factor. The Matched copy keeps `places` on a parameter
    moved by hand.
- **How the track is made.** The chosen file's sound is decoded once with `decodeAudioData`, at the rate of the page's
  `AudioContext` (44,100 in the tests' Chromium), and handed to a worker (`lib/sound/worker.js`, a module worker loaded by a
  relative address). There `lib/sound/render.js` runs the profile's `sound` list over the whole clip in 64-bit numbers, as
  `render_sound` does: each value is read from its curve and waves at control points 0.01 seconds apart and runs in straight
  lines between them, the effects run in the profile's order, and the result goes through the loudness guard
  (`lib/sound/guard.js`, the arithmetic of `sensorium/sound/guard.py`) with the caps of the video's own sound, always.
  Nothing in the page switches the guard off. A sound slider set by hand is held at that value at every time; with none set
  the track is the Python's within 1e-6 (`tests/sound.test.mjs`), and within 1e-5 as the 32-bit buffer the page plays
  (`tests/sound-page.test.mjs`). Measured on 2026-12-24 (AU-24) in the tests' Chromium on a cloud machine of
  four cores (Intel Xeon at 2.80 GHz), at 44,100 a second: 2.3 seconds for a 60-second stereo clip through the suppression
  and the comb (2.8 from choosing the profile to the track in place), and 2.5 seconds through the suppression and the
  voices of the deliriants-8 draft at 1 (3.2). In node on a machine of four cores 30 seconds of the test video's room at 1, the closed eyes' sound in the
  blinks included, take 3.2 seconds for the LSD draft, 3.7 for psilocybin, 3.2 for ketamine, 3.9 for DMT and 3.2 for the deliriant
  draft (2026-12-25, `docs/reports/AU-28.md`). The old track plays meanwhile.
- **A track that is out of date is dropped** (AU-24). The worker works through a render one entry of the sound list at a time
  and takes its messages in between two entries (`renderSteps` in `lib/sound/render.js`, which `renderSound` runs straight
  through). When the settings change while a track is being made, the page names that render to the worker (`drop`), so that a
  late word stops no other. The worker answers that it was dropped and with how many entries it had finished. The last track
  made and its number stay as they were, and the page asks for the track of the settings now. A new video, a change of
  levelling or another render gives up the one under way as well, before anything is written over. So a change waits for one
  entry at most: the longest is `auditory-distortion` in the psilocybin draft, 2.1 seconds for 30 seconds of sound. After a
  change of levelling the next track to come in comes in whole, however many are dropped before it. Tested in
  `tests/sound-worker.test.mjs` and `tests/sound-page.test.mjs`.
- **The voices** (`auditory-hallucination.js`, WB-28 step 4) are the Python's arithmetic, with its recurrences worked as plain
  loops. Since AU-19 (2026-12-04) they take their level from the clip's sound before the profile's first sound effect (`source`,
  which `render.js` hands every effect), as the Python does, so a profile that muffles the room first does not muffle them
  (tested in `tests/sound-recorded.test.mjs`). The rest of the arithmetic is as before: recurrences as plain
  loops, its rounding of a half to the even number and NumPy's sums in pairs, so that the same phrases start at the same
  samples. They draw every number from the whole-number hash (`lib/hash.js`) and one seed. The Python draws that seed from
  the stream its renderer gives the effect, which the page does not have; the page takes `defaultSeed(place, name)` of
  `lib/seed.js`, as it does for a picture effect. So the page and the command line give different voices for the same
  profile (the orchestrator's choice of 2026-12-03), each the same on every run, and each held to the same modules: the
  command line's to `sensorium/sound/effects/auditory_hallucination.py` by its own tests, the page's to this module, and
  this module to the Python's in `tests/sound.test.mjs`. Given the Python's seed (`seeds` in `renderSound`), they are the Python's within
  1e-12 in the tests. The track heard and the sound saved are made at different rates (the page's and 48,000), so their
  phrases and pitches are the same and their noise is not, as between two rates in the Python.
- **Tinnitus** (`tinnitus.js`, AU-06b) takes its seed as the voices do, and draws every other number from the hash. The drone's
  harmonics are each worked out from the two before (`s[k] = 2 cos(p) s[k-1] - s[k-2]`), not by a sine each (AU-24): within
  1e-9 of the sines (`tests/sound.test.mjs`), and in under a fifth of the time for the LSD, psilocybin and ketamine drafts. Its whine
  and crackle hold themselves to half of the guard's held cap: `render.js` hands every effect the guard's caps (`caps` in its
  context, as the Python's `SoundContext.caps`). Its clicks are drawn in seconds, so the heard and the saved track have
  clicks at the same times and noise that differs. Each part's level follows the input's level, the sound before the
  profile's first sound effect, which `render.js` hands every effect (`source` in its context, as the Python's
  `SoundContext.source`), not the sound it is handed: the main session's choice of 2026-12-03 (AU-07b), so that the DMT
  draft's ducking of the scene before it turns the scene down under the buzz and not the buzz with it.
- **The tone step** (AU-06b) is in the page's guard, last, as in `sensorium/sound/guard.py`: the high band over 1250 Hz of the
  sound is held to `toneCap` over 0.4 seconds and `heldCap` over 8 seconds, both worked out from the video's own sound, by a
  gain line and then one constant over the whole track. Its two filters run straight through, one sample at a time (the
  Python works the same recurrences in pieces, equal within 1e-12). Within 1e-16 of the Python's samples where it acts, in
  the tests. Measured in a module worker of the tests' Chromium on the shared four-core machine, for 60 seconds of stereo
  at 48,000: the caps take about 105 ms (about 40 without the tone step) and the guard about 160 ms where the tone step finds
  nothing to do and 225 to 265 ms where it acts (about 95 to 130 without it). The tone step acts on none of the lane's profiles
  over the test sounds that `tests/sound.test.mjs` runs (distortion, tinnitus, psilocybin-20 and dmt-21).
- **Knocks, steps and the slow heartbeat** (`knocks.js`, `heartbeat.js` and `modal.js`, AU-10 part 2) are the Python's arithmetic
  (`sensorium/sound/effects/knocks.py`, `heartbeat.py`, `sensorium/sound/modal.py`) in the same way as the voices: plain loops for
  the resonators and the low-pass, the rounding of a half to the even number, the hash of `lib/hash.js` and one seed, so that the
  same events start at the same samples. A knock or a step is a short impulse into a few damped resonances (every one falls by 60 dB
  in under a second, so nothing is held), a beat two low thumps, each with a soft, dull knock above it (AU-26); each is set by the clip's own largest sample over the 3 seconds
  before, read from the input as tinnitus reads its level (`source`, AU-26) and not from a room already muffled (half of it at `amount` 1, or half of -20 dB of full scale over quiet sound), and the loudness guard runs after them as
  after every effect. Given the Python's seeds they are the Python's within 1e-12 in the tests (`tests/sound.test.mjs`: the sweep,
  the noise and the clicks through `tests/profiles/knocks.json`, `heartbeat.json` and `docs/drafts/deliriants-30.json` at 0, 0.5 and
  1). With no seed the page's is `defaultSeed(place, name)`, so the page and the command line place the events differently, each the
  same on every run. They need nothing of the page but their entries in `sound-effects.json`, which lists them. Nobody has rated
  either, and every figure of both is guessed. The page's `deliriants-draft` has both, now as a copy of deliriants-15 (2026-12-03; AU-12 gave it the recorded voices).
- **The clip's own sound heard as voices** (`auditory-misinterpretation.js`, AU-14) is the Python's arithmetic
  (`sensorium/sound/effects/auditory_misinterpretation.py`) in plain loops: now and then, for a phrase of 1 to 3 seconds, the
  clip's sound above 150 Hz is split into 6 to 24 bands, each given the level of the same band of a phrase of the voices
  (cut from the readings, which `voices.js` fetches for this effect too; since AU-18 none is made in code), and held block
  by block to be no louder than what it replaces; where the clip is silent nothing speaks. Given the Python's seed and readings
  it is the Python's within 2e-14 in the tests (`tests/sound-misinterpretation.test.mjs`: a steady noise and the test video's
  room through `tests/profiles/misinterpretation.json`, and `docs/drafts/deliriants-17.json`). The page's
  `deliriants-draft` uses it second in its sound list, after the muffling, from the middle of its slider (2026-12-07, from
  reply 044's values). Nobody has listened to it, and every figure is guessed.
- **Clearer, circling and throbbing sound** (AU-17): `auditory-enhancement.js` (a presence lift at 2 to 8 kHz, a warmth lift
  under 250 Hz and a wider stereo image), `orbit.js` (the sound moves from ear to ear and back) and `pulse.js` (the level rises
  and falls, with a low-pass swept in step) are the Python's arithmetic (`sensorium/sound/effects/auditory_enhancement.py`,
  `orbit.py`, `pulse.py`) in plain loops, within 1e-6 of `render_sound` through their test profiles in the tests
  (`tests/sound-enhancement-orbit-pulse.test.mjs`). `orbit` makes a mono clip's sound two-channel. The page takes that: the
  player makes its buffer with the track's channels, not the video's; a crossfade between a one-channel track and a
  two-channel one copies the one channel to both ears first (`compose.js`, `widened`), as a browser plays one channel to two
  speakers; and a saved video encodes as many channels as the sound it writes has (`save-video.js`). The caps stay those of
  the one channel, so each ear is held to the level the clip had (`tests/sound-orbit-page.test.mjs`). The DMT and LSD drafts
  use all three, psilocybin two (no `orbit`) and ketamine one (`pulse`). Nobody has listened to them, and every figure is guessed.
- **How it is played.** While a profile with a `sound` list is in use, the video element is muted and the track plays with Web
  Audio from the video's time. What the track follows is a timeline (`lib/sound/player.js`): any `<video>` element
  (`videoTimeline`), the page's own or another one that plays in its place (`SoundPlayer.follow`, kept for a rendered copy of
  the clip, WB-29), or the test video (`clipTimeline`), whose clock it reads between frames and whose sound it loops. A chosen video's element loops (WB-53), and the track loops with it (`videoTimeline`'s `loop` is
  the element's). It starts on play, stops on pause and at the end of an element that does not loop, starts again at the new
  place after a move of the position (a move or a start that finds the track already in step at the video's rate, as a
  chosen video's own loop does, starts nothing), follows the playback rate, and starts again at the video's time whenever it has drifted more than
  30 milliseconds from it (looked at ten times a second). Each start and stop fades over 5 milliseconds, one after the
  other. At a rate other than 1 the pitch moves with the speed, while the element's own sound keeps its pitch (not handled
  yet).
  At a chosen video's loop the browser pauses the video for a moment while it seeks to the start, so the drift check may
  start the track again once a loop; the join is a hard cut in the clip's own sound, as it is on the test video; and a change
  of the settings near the end of the course waits for the wrap (`bringIn`), as it does on the test video (WB-53).
- **When the settings change.** The profile, the intensity, a sound slider or the tick box makes the track again in the worker.
  The old track plays until the new one is ready. The new one then comes in at a place 0.75 seconds ahead of the video (at
  the place itself while the video is paused), with a crossfade of 50 milliseconds. On a slow device it comes in further
  ahead (WB-56): the page measures how long each switch takes while the video plays, from the ask to the track ready to
  play, and where the last one took over 0.24 seconds the next ask is `1.5 * took - 0.24` seconds further ahead, up to 3
  seconds in all (all guessed), and on a clip that loops up to the clip's end less 1.15 seconds. Where a switch still comes
  too late at the longest lead, or 8 tries go by, the new track starts where the video is, as after a move of the position
  (the old fades out over 5 milliseconds and then the new fades in); each track was guarded whole, and a window across the
  join holds the end of one and the start of the other, as at a move. What is heard there, the old track, the
  two mixed and the new one, goes through the guard as one sound (`lib/sound/compose.js`). [Two tracks, each under the caps,
  can be over them mixed: the loud part of one beside the loud part of the other.] It is held in two parts. The guard is worked
  over 0.5 seconds before the crossfade and 1 second after it (the level step, the peak step and the high band's 0.4-second
  windows), which gives the guard of the whole to rounding for those (tested), and up to there the new track is the old one
  sample for sample, so the page changes the buffer it plays without a seam. Then the tone step's 8-second windows of the
  high band are held over the whole sound as heard, by lowering only what comes after the change: where a window that holds
  a block after the change is over the held cap, the blocks after it are lowered by the gain that brings the window to the cap
  with what came before it left as it was (`holdAfter`, tested to be under every cap, with every sample before the stretch the
  old track's). After a change from one held high tone to another, the new sound may come in quieter for up to 8 seconds;
  nothing heard is ever over a cap. [AU-06b found that an 8-second window of the high band that straddles the change was not
  seen by a stretch of 0.5 and 1 second: two tracks, each a 6 kHz tone on its own side of the change and each under the held
  cap by itself, came out 1.10 times over it. The stretch was made 8.5 and 9 seconds on 2026-12-03 to see it, and the new track
  was then asked to come in 8.75 seconds ahead: on a clip with less than that left it never came in, and on a longer one it was
  heard 8.75 seconds late. WB-30 put the stretch back and holds those windows forward only.] `tests/sound.test.mjs` holds
  the hold for a tone of 4 seconds on each side of the change, for an old tone held right up to the change that is under the
  cap alone, and for a clip under 8 seconds, and `tests/sound-page.test.mjs` holds that a change of the profile or of the
  intensity is heard within 2 seconds of the track being made, on a clip and on the looping test video.
- **What goes round after a change** (AU-28). The sound of the change, which is the old track up to its place and the new one
  after it, is played once. One second after the crossfade the whole new track takes over, guarded by itself: the two are the
  same samples from there on, so nothing is heard at the join (`over` in `lib/sound/compose.js`). Where the hold of the 8-second windows has
  lowered the new track, it takes over when the hold ends or as the track goes round, whichever comes first. It is a second
  node, started at that sample by the sound's own clock and not by a timer (`arrange` in `lib/sound/player.js`). The page asks
  the worker for it (`whole`) as the change is committed, so the switch waits for nothing more. After a move of the position, or
  a release of "Hold to compare", or a fallback, the whole new track plays at once. A pause and a play in the same place, or
  another playback rate, goes on with the change. The next change is worked from what was heard before it: the change itself
  in the same round, and the whole track once that has gone round or the position has moved (the page says so to the worker,
  `taken`). [Until AU-28 the change went round, so the old substance was heard again up to the place of the press on every
  round, and intensity 0 was not the input there.] `tests/sound-worker.test.mjs` plays the player's nodes sample by sample in
  node, and `tests/sound-page.test.mjs` reads the nodes that the browser was given.
- **Closed eyes** (AU-28). A profile's `closed.sound` (`docs/PROFILES.md`, "Closed eyes") is mixed into the track over the picture's own
  blinks (`blinkSpans` in `lib/sound/render.js`), so it is in the track that goes round and in a saved video. It is worked on the open sound with everything under 30 Hz taken off (`lowCut`, AU-29), so that a song's bass drum does not make the guard turn the closed sound down. The visitor's button
  plays the closed sound from end to end ([closed-eyes.md](closed-eyes.md), "Closed eyes"). For that the worker keeps two more tracks in 32-bit
  numbers for a track of 60 seconds or less: what the open list gave before the guard, and the closed sound (`closedSteps`), which it makes from the first in its spare time once the
  open track has come in and 2 seconds have gone by with nothing asked for (guessed; `QUIET` in `lib/sound/player.js`), one entry at a time, and drops as soon as other settings are asked for. The closed sound goes through the
  guard with the caps of the input, as every track does, and is turned down by 2 parts in ten million, so that rounding to 32
  bits puts no window over a cap. [An entry cannot be broken off, and some take over a second: made at once, it held up a press that came
  soon after a track by about 0.6 seconds.]
- **Levelling** (AU-16). A box, "Level the sound", shows whenever a video's sound (or a scene's) has been read. It is
  ticked by default and remembered with the page's other settings (WB-31, [settings.md](settings.md), "Compare, keys and what the page remembers"; a browser that
  keeps nothing gets it ticked). With it ticked, the worker levels the decoded sound (`level` in `lib/sound/guard.js`, the arithmetic of `level` in
  `sensorium/sound/guard.py`) before it works out the caps, so every track is made from the levelled sound and held to its caps: one
  gain for the whole clip that brings its level to -23 dB of full scale, no higher than puts its largest sample at -1 dB, by at most
  +24 dB, and never down (`docs/SOUND.md`, "Levelling, and what the loudness guard holds to"; the figures are guessed). Levelling is
  a change of volume, as the listener's own knob is, not an effect: with the box ticked the page plays the levelled sound at every
  intensity, and intensity 0 gives the levelled input with no effect applied. With a profile that has no `sound` list the levelled
  sound plays here and the element is muted (`SoundPlayer.active`), except where levelling leaves the sound as it is (a gain of 1),
  when the element plays its own sound, which is the same. Unticked, the page plays as it did before AU-16. Turning the box on or off
  makes the track again from the start (the sound, its caps, the track), and the new track comes in whole, with no crossfade: the
  old one fades out over 5 milliseconds and the new one fades in, as after a move of the position. Save video levels its own cut of
  the sound at its own rate with the same function, then writes it `LOSSY_MARGIN` down; its gain is not held to the playing
  track's, since the span and the rate differ. The page's gain is the Python's within 1e-9 on the same samples (measured: 0 to
  1.4e-14 apart, `tests/sound.test.mjs`; 6.8e-14 on the test clip in the browser, `tests/sound-page.test.mjs`).
- **The tick box.** "Change the sound as the profile does" shows while a video's sound has been read and the profile has a
  `sound` list. It is ticked whenever a profile is chosen. Unticked, the track is the video's own sound, brought in the same
  way. The line under it names the sound effects, says what each does, and says that the changed sound is never louder than
  the levelled sound's loudest moment while "Level the sound" is ticked, or the video's own while it is not. Once a changed track has been heard, a profile without a `sound` list plays the video's
  own sound through the same path, so that the change back is under the guard too.
- **The sound of the page's own scenes** (AU-25, `lib/sound/scenes.js`). Each scene's clip has the sound of its place, made in code:
  10 seconds that loop with the picture, the same on every run. Nothing recorded is used, and nobody has listened to any of it.
  Until AU-25 all three had one quiet room (`lib/sound/room.js`, which the tests still use as an input).
  - The hillside: wind in dry grass (three bands of noise from 200 to 1,150 Hz that wander, and the rustle of the grass up to
    8,000 Hz, which follows the wind), one gust from 5.6 to 8.2 seconds, and three small calls at 2.0, 5.1 and 8.3 seconds, the last
    farther and duller. The calls are shaped on figures measured on the real ones in the hillside's own video
    (`web/scenes/SOURCES.md`): near 2,300 Hz, a quick rise of about 150 Hz and a slight fall, a small waver and a faint second part
    near 1,700 Hz.
  - The moss path: leaves that stir in small flurries (1,500 to 7,000 Hz), a thin run of water at the right (short falling tones of 400
    to 1,400 Hz) and one small far bird, two notes long, at 6.3 seconds.
  - The bedroom: a mantel clock at the left that ticks once a second, the hum of a house (60, 120 and 180 Hz), the soft air of the
    room, a creak of a floorboard at 3.1 seconds and a car that goes by outside, dull, from 4.6 to 8.8 seconds.
  - Every other figure is guessed. The top of `scenes.js` says how a scene meets its own beginning, and its list `SOUNDS` has every single
    sound with its place, level and pitch.
  - The whole is set to -40 dB of full scale (under the guard's quiet level, so its caps are the quiet ones). Levelled, the loudest 0.4
    seconds of each is at most 3 dB over the old room's (`tests/sound-scenes.test.mjs`).
  - It plays whenever the clip plays, as it is or as the profile changes it. The picture of a profile that hears the sound follows
    it, so a call brings a small swell. It is made on the page's main thread when a scene is first shown, in up to 1.5 times what the
    old room took, and kept. A saved video of the scene has it too, through the same path (WB-72, [saving.md](saving.md)).
- **The sliders.** Each entry of the `sound` list has a box of its own after the picture's, named by the effect's title in
  `sound-effects.json` and "(sound)", with a
  slider for each parameter in the page's own style (`.sound-param`, ids `sound-<place>-<parameter>`). They show the value at
  the video's time, as the picture's do. Reset puts them back too.
- **Recorded voices** (AU-12, AU-18). Every phrase of the voices, and every misheard phrase's speech, is cut from four LibriVox
  readings (AU-08): public-domain recordings of 30 seconds each, mono at 24,000 a second, in `sounds/voices/` and credited in its
  `SOURCES.md`. No voice is made in code: until AU-18 (2026-12-04) a parameter, `recorded`, chose between the readings and voices
  made by formant synthesis, and the owner asked for the ones made in code to go. A profile that names `recorded` is refused as one
  that names any unknown parameter is (tested). `lib/sound/voices.js` reads the four files by relative URL (`fetch`) and decodes
  them with an `OfflineAudioContext` of 24,000 a second, so that nothing is resampled, **only when** an `auditory-hallucination`
  or `auditory-misinterpretation` entry's `amount` is above 0 at some intensity (a point of its curve or of a wave's depth) or a
  visitor moves its `amount` slider above 0 (`usesRecorded`),
  **once a page**, and hands them to the sound worker (`{ type: 'voices' }`), which keeps them for every track after. A page with
  no such profile never asks for them. The worker cuts the grains, whispers by linear prediction and works the FFTs it needs
  (`lib/sound/fft.js`, a radix-2 transform in plain JavaScript, no library) as the Python does
  (`lib/sound/auditory-hallucination.js`, `recordedSound`). Given the Python's seed and readings the page's track is the
  Python's `render_sound` within 1e-6 (`tests/sound-recorded.test.mjs`: noise and silence at two rates, a whisper-heavy, a
  murmur-heavy and a mixed setting at `vary` 0.4 and `deep` 7, and the draft deliriants-14, under the caps), measured at AU-12
  1.3e-9 at most for whispers and 1.2e-14 for murmurs. The sliders of `vary` (how far a phrase's nearness moves
  from its voice's own) and `deep` (how far down a deep voice's murmur may move, in semitones) are there as for any sound
  parameter. What the browser decodes is not quite what the Python reads: Chrome divides a positive 16-bit sample by 32767 and a
  negative one by 32768, where ffmpeg divides both by 32768, so the browser's positive samples are 1.00003 times too large
  (largest difference 1.5e-5, under one 16-bit step, on 720,000 samples a reading; the negative and zero samples are equal;
  measured in `tests/sound-recorded-page.test.mjs`). `readVoices` puts every sample back on the whole number over 32768 that it
  came from (`wholeSteps`), after which the browser's samples equal the Python's bit for bit (tested). If the readings cannot be
  read or decoded, the page adds a sentence to the sound's line under the tick box saying so, leaves every phrase out (none is
  made in code in its place, the owner's word of 2026-12-04; tested), and refuses nothing. Reading and decoding took under a second in the tests'
  Chromium; a 60-second stereo clip through deliriants-14's sound at 1 took the worker 4.6 seconds (measured, not held; the
  suppression and the voices of deliriants-8 took 2.7). The sentence is put there by `SoundPlayer.onChange` (`lib/sound/player.js`),
  which appends `voicesNote` to `#sound-note` after the page writes the line.
- **No sound waits for the readings (PF-05).** The four readings are 2.75 MB, about 14 seconds on a slow line. The first track is made without
  the voices and comes in; then the readings are asked for (`SoundPlayer.readVoices`). Once they are there the track is made again and comes
  in by the usual crossfade under the guard, if the profile on show still wants them. The sound of a substance pressed meanwhile waits
  for nothing. `soundState().busy` is true until then.
- **A course that starts at a press (PF-05).** The worker's `start` is the second of the track at which the course begins (`docs/page/course.md`,
  "Where it starts"); it can be under 0. The worker turns its input so that it begins there (`turned`), renders it, and turns the result back. Turning
  joins the input's end to its beginning, so an input that is loud at both has caps up to 3 dB over the real one's: where the start is not 0 the
  result goes through the guard once more, with the caps of the input as it is (`turnedBack`). The closed eyes' sound is made in the same way.
- **What is left alone.** A picture, a video with no sound the browser can read, and a profile without a
  `sound` list (while no changed track has been heard for this video): the element plays its own sound, as before, and the
  tick box does not show. A sound of more than two channels is not changed (the Python refuses it too).
- **Not held.** A move of the position puts two places of the track side by side, as the video's own sound does: a stretch of
  0.4 seconds across a move is not held to the caps. The 32-bit buffer that plays rounds the guard's 64-bit samples. The tone
  step leaves unheld what the Python's text says it leaves (a tone is not told from noise, one bright burst raises the held
  cap for the whole clip, nothing knows the listener's volume), and across a change of track its 8-second windows are not
  held (above).
- **What it relies on.** `decodeAudioData`, `AudioBufferSourceNode` with sample-timed `start` and `stop`, `GainNode`, module
  workers, and `requestVideoFrameCallback` for the picture as before. The browser starts sound only after a visitor's press:
  the Play button resumes the `AudioContext`.
- **An iPhone on silent** (AU-24). Web Audio follows an iPhone's ring switch, so a visitor whose phone is on silent heard nothing.
  Where the browser has `navigator.audioSession`, the page sets its `type` to `playback` at a press that lets the sound start
  (`SoundPlayer.resume`, `lib/sound/audio-session.js`), and never outside a press, since setting it stops the sound of other
  apps. While the room is heard it is `play-and-record` ([camera.md](camera.md), "Hearing the room"). Where setting it throws,
  the page goes on as before. It helps from iOS 17 on (WebKit bug 237322). Not tried on a phone: the tests use a stand-in
  (`tests/sound-session.test.mjs`).
- **The test hook.** `window.sensorium.soundState()` says where the sound stands (`state`, `mode`, `position`, `videoTime`,
  `muted`, `playing`, `rate`, `fallbacks` (how many tracks came in where the video was because no switch came in time, WB-56),
  what the worker said of the last track made, and `asked` and `done`: how many times the sound
  has been asked for, and the newest of those asks that has come in, so that a test waits for the track it asked for), and `window.sensorium.soundTrack(which)`
  gives a copy of the last track made (`'made'`), of the sound the effects start from (`'input'`: the video's own sound,
  levelled while "Level the sound" is ticked) or of the video's own sound as decoded (`'own'`), as base64 of 32-bit floats.
  `soundState()` also gives `levelling`, the gain levelling gives this video's sound, and `levelled`, whether the track is made
  from the levelled sound (AU-16).
  `window.sensorium.soundFollow(video)` moves the track to another `<video>` element, and
  `window.sensorium.videoElement()` gives the page's own one, which is not in the document.
