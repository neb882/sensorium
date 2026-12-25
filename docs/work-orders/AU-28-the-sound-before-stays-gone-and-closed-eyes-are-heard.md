# AU-28: the old substance's sound stays gone, and the sound changes when the eyes close

> **Status 2026-12-25:** built in two rounds, reviewed and merged into the session branch.
> **2026-12-25, round 2** changed two points. The table of blinks below is on the course's clock, which the picture does not follow on a clip that loops under a course (FX-100 is to mend the picture). Near the end of a round a press or a release takes a shorter crossfade, and does not wait for the next round.

**Branch:** `au-28`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours, no download, no renders to keep.

Work in the order of the steps and commit after each. Step 1 stands without the rest. If three hours have gone and step 4 is not standing, leave step 4 out and say so.

## Decides

Two faults a listener hears on today's page. Both were measured on 2026-12-25 at 1121f4b.

1. **The substance pressed before comes back.** The page plays one track, 30 seconds long as the page opens, and goes round it. When a visitor presses another substance or moves the slider, the new track comes in at the place the video is at.
   What stands before that place in the track is still the old sound, and nothing ever changes it. So once the track goes round, the old substance is heard again up to the place of the press, on every round, until something else is changed.
   - After psilocybin, LSD, DMT and ketamine were pressed in turn, the track the page went on playing was psilocybin from 0 to 10 seconds, LSD to 14, and ketamine from there to 30. The picture was ketamine throughout.
   - With the slider then put to 0, the track was psilocybin to 10 seconds, LSD to 14, ketamine to 17, and the clip's own sound only from there. So intensity 0 is not the input on the page.
   - The code is `bringIn` in `web/lib/sound/player.js`, which keeps the answer of `switch` as the buffer that loops, and `crossfade` in `web/lib/sound/compose.js`, whose result is the old track before the change by design.
   - A chosen video has the same fault, and there a move back to before the change plays the old sound too (read in the code, not tried).
2. **The eyes close and the sound does not notice.** The button and the blinks take the picture to another place: a dream's kitchen, a vast dark hall, a being. The sound of the open scene goes on as it was.
   - Pressing "Close your eyes" on ketamine asked for no sound in 8 seconds, and the track before and after was the same, sample for sample.
   - No draft uses what AU-13 built for blinks (`blinks` and `dip` of `auditory-suppression`), so a blink changes no sound either. `docs/PLAN.md` names "ducked with each blink" in the deliriants' bar, and nothing does it.
   - The two references that show closed eyes with sound do not agree (`docs/exchange/048-other-makers-beside-the-drafts.reply.md`, part B.2, a second model's description). In one the sound turns to a deep, echoing, low wash as the eyes close and comes back over about 2 seconds as they open. In the other it goes on as it was. This order takes the first.

The owner has said that the sounds seem right so far. So with the eyes open every sound stays as it is, and nothing here is a redesign.

## Files

May touch:

- `web/lib/sound/player.js`, `web/lib/sound/worker.js`, `web/lib/sound/render.js`
- `web/lib/sound/voices.js`, only `usesRecorded`
- `web/lib/sound/compose.js`, only to say where its hold ends
- `web/lib/profile.js` and `sensorium/profile.py`, only the check of `closed`
- `web/lib/save-video.js`, only if the closed sound does not reach it by itself
- `web/app.js`, only `setEyes`, `soundSettings` and the hooks for the tests
- `web/profiles/*-draft.json`, only the new key `closed.sound`
- `web/tests/sound-page.test.mjs`, `sound-worker.test.mjs`, `sound-places.test.mjs`, `sound-told-apart.test.mjs`, `closed-eyes.test.mjs` (its test of the loaders), and two new files, `sound-closed.test.mjs` in node and `sound-closed-page.test.mjs` in the browser
- `tests/test_profile.py`
- `tools/scene_sounds.mjs` and `web/tests/scenetools.mjs`, only so that `cells` takes its length from the sound it is given
- `docs/PROFILES.md` ("Closed eyes"), `docs/SOUND.md`, `docs/page/sound.md`, `docs/page/closed-eyes.md`, `docs/reports/AU-28.md`

May not touch:

- `web/lib/sound/guard.js`, `sensorium/sound/guard.py`, and what `compose.js` holds a change to. The guard's rule stays as it is.
- The `sound` list of any draft, and any sound effect's own file.
- `web/effects/`, `web/lib/render.js`, `web/lib/flash.js`, and any picture.
- `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. Say in the report which lines of the plan are out of date.

## Do

### 1. Each round plays the newest track

1. A change still comes in as today, with today's crossfade under the guard.
2. Where the stretch of the change is over, the page goes on with the whole new track, made and guarded by itself. From there on the two are the same, sample for sample, so nothing is heard at the join.
3. Where the hold of `holdAfter` has lowered what comes after a change (`heldGain` under 1), the two are the same only after the hold ends, at most about 8 seconds on. The whole track then takes over there, or as the track goes round, whichever comes first.
4. Start the whole track by the sound's own clock at the exact sample, and not from a timer. [A timer is late on a busy page, and a change can come 1 second before the end of the round.]
5. The switch itself must get no slower. Ask the worker for the whole track after the change has come in.
6. These go through the same change, so think of each: a second change before the whole track has taken over; a pause and a play; a move of the position back to before the change; Compare held through a change; the tick boxes; a change of the levelling, which already comes in whole; `fallBack`; a change of the playback rate; a change asked for near the end of the round.
7. The next change crossfades from what was heard in the 8 seconds before it, not from what the buffer held. Tell the worker when the whole track has taken over.

A trial in a scratch copy did this with one more node started at the right sample, and one more message to the worker. After the same four presses the track was ketamine from 0 to 30 seconds, and with the slider at 0 it was the clip's own sound from 0 to 30. All 36 tests of `sound-page.test.mjs` passed on it, those on a slow device among them. The trial did not mend `fallBack`, nor the case of point 3.

### 2. A profile says what the closed eyes sound like

This section is the plan that a change to the shape of a profile needs.

1. `closed` takes one more key, `sound`: a list in the shape of the profile's own `sound`, left out or empty for none. Both loaders check it by the rules of `sound` and refuse the same things in the same words. The Python render ignores it, as it ignores the rest of `closed`.
2. The closed sound is the list worked on what the open list gives, before the guard. The two are mixed by one weight, and the guard then holds the whole, once.
3. For a blink the weight is the closed picture's own: `closed * s(e / arrive)` while the eyes are shut, and as they open the larger of the lids' closedness and the linger, times what it was (`docs/PROFILES.md`, "Closed eyes"). It is worked out from the same `blinks`, seed and version as `viewClosed` has. So a saved video has it too, from the same function.
4. Only the blinks and half a second before each are worked, not the whole clip.
5. Each entry's seed is `versionSeed(version, i, 'closed ' + name)`. An entry reads its curves at the clip's own seconds.
6. With no `closed.sound`, or with every entry off, the samples are today's to the last bit. So do not run the mix at a weight of 0. [The trial ran it once with an empty list, and the digests of `sound-places.test.mjs` moved by rounding alone.]
7. Intensity 0 gives the input. A strength's curve starts at 0, as in every list.
8. `closed.sound` is heard with no `sound` list too, or with every entry of it off: the closed list is then worked on the input. `renderSteps`, `soundToWrite` (`save-video.js`) and `changing` (`player.js`) all return early there today, so each must look at both lists.
9. Both loaders refuse a `spread` in `closed.sound`, in the same words. [The versions do not reach that list, so a spread there would do nothing and say nothing.]
10. A closed entry is handed the same `source` as an open one: the input. [The voices take their level from it.]

### 3. The five lists

Start from these. All are effects that are built, and every figure is guessed. A strength's curve here is `[[0, 0], [0.3, value]]` and any other value is held. Tune them only to meet "Done when".

| Draft | What it should be | The list |
|---|---|---|
| psilocybin | Warm and soft, breathing, in a wide room | `auditory-suppression` muffling 0.55, cutoff 1100. `auditory-distortion` waver 40, pace 0.23, room 0.7, decay 6, damping 0.6, keep 1. `auditory-enhancement` amount 0.6, bright 0, warm 1, wide 1 |
| LSD | The scene turning round the head, with a slow metallic sweep | `auditory-distortion` mix 0.7, feedback 0.8, delay 8, sweep 0.8, rate 0.15, room 0.85, decay 5, damping 0.4, keep 1. `orbit` orbit 0.9, turns 0.2. `auditory-suppression` muffling 0.35, cutoff 1600 |
| DMT | The scene nearly gone in a vast hall with a low rush under it | `auditory-suppression` muffling 0.7, cutoff 700, quieting 0.25. `auditory-distortion` mix 0.5, feedback 0.85, delay 9, sweep 0.8, rate 0.08, room 0.9, decay 6, damping 0.4, keep 1. `static` amount 0.6, low 110, high 420, every 0, grit 0, width 1 |
| ketamine | Far off, at the end of a great dark space, as its picture is | `auditory-suppression` muffling 0.8, cutoff 700. `auditory-distortion` room 1, decay 6, damping 0.8, keep 1. `static` amount 0.5, low 100, high 400, every 0, grit 0, width 1 |
| deliriants | The world outside dulled as through a wall, and two people talking in the room, as people do | `auditory-suppression` muffling 1, cutoff 350, quieting 0.45. `auditory-hallucination` amount 0.5, voices 2, whisper 0, talk 1, near 0.6, spread 0.4, vary 0.6, deep 0 |

The deliriant's is a waking dream: vivid, real and ordinary, with nothing of a horror film. So no whisper, no deepened voice, no drone. Its voices are cut from the readings the page already has, and `usesRecorded` must see the closed list too.
A bright, ringing list wakes the guard's 8-second hold, which then dulls the open sound for seconds before and after the blink. A first LSD list did so. The one above does not.

### 4. The button

1. While the button is held, the track heard is the closed sound throughout (the weight is 1 from end to end, and a blink adds nothing). Letting go brings the open track back.
2. The worker keeps what the open list gave before the guard. Once the open track has come in, it makes the closed track from that in its spare time, one entry at a time, and drops it as soon as anything is asked for (AU-24's way). It never holds an open track up. Pressed before it is ready, the button is heard when it is ready.
3. It comes in by today's `switch`, with a crossfade of about 0.6 seconds on the press, and of `closed.linger` on the release where the profile has one (0.3 seconds where it has none). `crossfade` takes the length already. The wait near the end of a round must count the longer crossfade.
   In a short round it never fits: `LEAD`, a crossfade of 1.5 seconds and `AFTER` make 3.25 seconds, and `bringIn` would wait eight rounds and then come in with no crossfade at all. So shorten the crossfade to what the round has room for, and never below today's `FADE`. A round too short for that does what it does today.
4. The last press wins. A change of the profile, slider or version while the button is held brings in that profile's closed track.
5. With "Change the sound" unticked, with Compare held, or with a profile that has no `closed.sound`, the button changes no sound.
6. Keep the two extra tracks as 32-bit numbers. For a track over 60 seconds (guessed) keep neither, and make the closed one at the press. That press runs the open list again, and is heard later: say so in `docs/page/closed-eyes.md`.
7. The live sound of the camera's room (`stream.js`) stays as it is. The manual says that it does not follow the eyes, not built yet.

### 5. Documents

`docs/PROFILES.md` and `docs/SOUND.md` say what `closed.sound` is. `docs/page/sound.md` says what goes round after a change. `docs/page/closed-eyes.md` says "The button changes no sound": write what it does now. In `docs/page/sound.md` the sentence "No page profile uses any of the three yet" is out of date: the DMT and LSD drafts use all three, psilocybin two and ketamine one.

## Measure

One table in `docs/reports/AU-28.md`, for each draft at its opening intensity (psilocybin and LSD 0.5, DMT 0.95, ketamine and deliriants 0.7) on each of the page's three scenes, over the 30-second course: the seconds of its blink, the loudness of open and closed there (LUFS), the difference in dB (`cells` and `difference` of `tools/scene_sounds.mjs`), the guard's gains, and the milliseconds for the open track, for the blinks' closed sound and for the button's.

Ketamine shuts its eyes twice in the course, from 5.8 to 13.1 seconds and from 19.1 to 26.4. The other four do so once.

`cells` reads the first 10 seconds alone. Cut both sounds to the stretch first, and let it take its length from the sound it is given. The repository has no measure in LU: use the `rms` of `web/tests/scenetools.mjs`, in dB, wherever this order speaks of loudness, or ffmpeg's `ebur128`, and say which.

The trial, for comparison, in node on a machine others were using. Its differences are for the closed track from end to end, as the button plays it. Mixed by the blink's weight they are about 1 dB smaller. For ketamine it worked one blink of the two:

| Draft | Its blink in the course | Louder or quieter closed, over the three scenes | Difference | Time added for the blink | The button's track |
|---|---|---|---|---|---|
| psilocybin | 18.5 to 23.0 s | 3.0 dB quieter to 2.9 louder | 4.9 to 5.0 dB | 0.5 to 1.1 s on 4.8 to 10.5 | 2.6 to 4.6 s |
| LSD | 20.7 to 25.0 s | 2.6 dB quieter to 0.1 louder | 3.5 to 3.7 dB | 0.6 to 1.2 s on 3.6 to 7.9 | 2.1 to 3.8 s |
| DMT | 9.3 to 16.2 s | 4.4 dB quieter to the same | 7.0 to 8.7 dB | 0.6 to 1.3 s on 4.9 to 10.8 | 2.2 to 4.1 s |
| ketamine | 19.1 to 26.4 s | 4.5 dB quieter to 0.8 louder | 8.1 to 9.4 dB | 0.7 to 1.0 s on 3.9 to 6.1 | 2.1 to 2.6 s |
| deliriants | 6.6 to 12.3 s | 2.5 to 4.0 dB louder | 9.9 to 14.8 dB | 0.3 s on 5.3 to 7.8 | 0.6 to 0.8 s |

For scale, today's LSD and psilocybin at 1 are held to at least 2.9 dB apart by the same measure (`sound-told-apart.test.mjs`).

## Done when

1. **The old sound stays gone.** A browser test in `sound-page.test.mjs`, on the test video with no come-up and no come-down, so that a round is 10 seconds: two substances are pressed one after the other, and in the round after that everything the page plays is the second one's track. It reads the sound nodes that were started (which buffer, from where, when) and not only `sound.buffer`. The same test puts the slider to 0 and finds the input. Tried so on 2026-12-25 with LSD and then ketamine: today 3 of the 10 seconds were not ketamine's, and after the slider went to 0, 2 of the 10 were not the input. On the trial all 10 were right both times.
2. The whole track takes over with no step: at the join the two buffers are equal over 0.1 seconds, and a test with a high tone, where the hold acts, takes over only after the hold. In the trial the join was equal to the last bit, and a 6 kHz tone at its cap on both sides of the change gave a `heldGain` of 0.385.
3. **The closed eyes are heard.** `sound-closed.test.mjs`, for the five drafts and three scenes over the course: from the second the closed picture has wholly arrived (the blink's start, `close` and `arrive`) to the second the lids start to open, the closed sound differs from the open one by 3 dB or more, and is within 5.5 dB of its loudness. More than 0.7 seconds from a blink every sample is the open track's. Today the difference is 0.
   A second reading worked the lists above with the blink's weight: LSD was the least, at 3.55, 3.80 and 3.23 dB on the three scenes, ketamine's second blink on the moss path was the furthest in loudness, at 4.90, and no sample outside differed.
4. Without `closed.sound` the samples are today's. `sound-places.test.mjs` holds its digests with that key taken out of the drafts, and no digest is written again. `sound-told-apart.test.mjs` is about the open sound, so it takes the key out too. [With the key in, LSD on the room was 3.04 dB quieter than its bound of 3, since a blink falls in its ten seconds.] In the trial the first gave 11 of 11 without the key.
5. Every closed track, and every change to one and back with the longer crossfade, is under the caps of the input: level, channel, peak and tone. In the trial, on the hillside, all five drafts were at or under all five caps, for a press with a crossfade of 0.6 seconds and a release with one of 0.3 and of 1.5. Take the guard off the closed track and show that a test fails.
6. At intensity 0 the closed track is the input, sample for sample. It was for all five in the trial.
7. **The button**, in `sound-closed-page.test.mjs`: pressed, the closed track is what plays, and the picture's button still works on a still. Let go, the open track is back, sample for sample. On a track of 60 seconds or less the press starts no render of the open list. It holds up no slider change that comes after it. It is heard within the time that `sound-page.test.mjs` gives any other change on the same runner. In the trial a press took 1.4 to 7.3 seconds with software drawing on a machine under heavy load, so do not hold it to a tighter figure than that file does.
8. A saved video of a draft that shuts its eyes has the closed sound in the blink. One test, in node, through `soundToWrite`. In the trial the deliriants' file changed in its blink and nowhere from 14 to 20 seconds.
9. Both loaders refuse the same broken `closed.sound` in the same words, in `closed-eyes.test.mjs` and `tests/test_profile.py`.
10. The table under "Measure" is filled, and the time a track takes grows by no more than a quarter for the four drafts that shut their eyes once, and by no more than a half for ketamine, which does so twice. A second reading found 3 to 20 percent for the four and 34 to 44 for ketamine. [A visitor waits for it after every press.] If ketamine's can be had for less without changing what is heard, do it.
11. The quick Python tests in `CLAUDE.md`, "Checks", every test that reads a draft, and `node --test` on `sound`, `sound-page`, `sound-worker`, `sound-places`, `sound-told-apart`, `sound-scenes`, `sound-session`, `sound-recorded-page`, `closed-eyes`, `live-sound` and `save-video` in `web/tests/`. CI on the branch's head, read.

## Not in this order

The sound of each of the dream's own places (a kitchen, a street, a waiting room), the ringing bursts of the deliriants, the level of the DMT whine and of the low drones, noise heard as music, and the differences in loudness between substances. No open `sound` list is tuned here.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/AU-28.md` with the table. Nobody can say from a measurement that a sound is right: say that no one has listened, and name the one draft whose closed sound the owner should hear first.
