# AU-30: at the top of ketamine, steady noise turns into a far-off chord

> **Status 2026-12-26:** written and read by a second reader. It waits for the owner, who has the listening file.

**Branch:** `au-30`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session. **Page only.** It is made from the clip's own noise, with no recording.

## What a listener gets

Wind, water or a fan slowly gathers into a faint chord and lets go, over 9 to 13 seconds, about four times a minute. Speech and songs stay as they are. Nobody has listened to it. The owner hears a listening file first, and the second commit waits for that word.

Source: `docs/research/sound/report.md`, lines 211 to 217. Of three volunteers in a scanner, one heard its noise as drums, then music. Another heard music he knew. Claim no more.

## What was tried

A trial stood in the page's code and was taken out. It is `AU-30/trial.patch` beside this file, made on `4562dd6`; it also holds the beat, which is not to be built. "Notes" is how far the notes stand over the noise in the ear's own band round each, in the finished sound at intensity 1. They are first heard at about -3 to 0 (guessed).

| Measured | Figure |
|---|---|
| Notes, a made fan, four seeds, last in the list, `music` 0, 0.3 and 0.6 | -14.5, -3.5 and 0.9 dB |
| The same on a snow clip with real wind | -15.4, -3.1 and 1.1 dB |
| Notes at 0.5 at each of the five places in the list | within 0.4 dB of one another |
| Level by the second against today | within 0.6 dB on the fan, 1.1 on the page's scenes |
| Four readings, 30 s each, six seeds | the change is 115 dB under the speech, or nothing |
| Share of the time it is on, over a tenth of its strength, on steady noise | 0.59 |
| Cost | 8 ms for a second of sound, beside 84 for the ketamine list |
| `music` 0, and intensities 0, 0.25 and 0.5 of the draft | the same bytes as today |

**Where it is weak.** A forest clip's wind lies 35 to 45 dB under its birds, so the chord is faint there. While the eyes blink shut the closed list's sound covers it.

**The beat was tried and is left out.** The noise's level was shaped at 70 to 130 a minute before the chord. At depth 0.7 it swung by about 2 dB, beside 4 to 7 dB of ketamine's own `pulse`.

## Build

**First commit: the effect.**

1. `sensorium/sound/effects/auditory_misinterpretation.py`, `params` (line 242). Add `music` (0 to 1, default 0, `strength=True`), `apart` (8 to 60, default 16) and `turn` (5 to 15, default 11), after `bands`. They are the first page-only sound parameters: begin each text with "Page only". The Python's `apply` (line 278) returns its input where `amount` is 0 throughout.
2. Write `web/sound-effects.json` with `uv run sensorium effects --sound --json --output web/sound-effects.json`.
3. `sensorium/cli.py`, `_check` (line 374): put `music` after `page only:` where an entry's `music` is above 0 somewhere, as `places` is.
4. `web/lib/sound/auditory-misinterpretation.js`. `apply` (line 199) also takes `source`. Where `music` is 0 throughout, today's path runs untouched. Else a new class `Music` works on the result. Add no module.

`Music` takes the sound in pieces of any size and gives the samples of the whole. It looks at the past alone, on a grid of 64 samples from the clip's start. Every figure below is guessed.

- **Judge.** Frames of about 85 ms of `source`, 200 to 3000 Hz, with a memory of 1 s. *Steady* is the mean step of the level between frames, each held to 8 dB: open at 1.6 dB, shut at 3.2. *Broad*: average the log spectrum over time. For each bin, take the log of the mean power of those averages over the 17 bins round it, less the bin's own. Average that from 200 to 3000 Hz. Open at 0.6 dB, shut at 1.2. The gate opens over 3 s and shuts over 0.4 s.
- **Turns.** From the seed: a first note of 196 to 247 Hz, minor (0.6 of the time) or major, and the times. The first turn starts at 0.5 to 2.5 s. The gap after a turn is `apart` less its length, times 0.6 to 1.4, and at least 1 s. A turn is 0.85 to 1.15 times `turn`. It rises over its first 0.45 and falls over its last 0.4. It ends before the sound does, or is left out if under 5 s remain.
- **Chords.** Six notes, in semitones: minor 0 7 12 15 19 24, major 0 7 12 16 19 24, open 0 7 12 14 19 24. A turn of 8 s or more moves once to a second chord that shares notes, by a cross-fade between 0.45 and 0.65 of it. Make about four second chords for each key. No known tune.
- **Dip and notes.** `share` is swell times gate times `music`. A band-pass at 447 Hz, Q 0.5, times `1 - sqrt(1 - share)`, is taken out. The same sound through resonances 0.008 of each pitch wide comes back times `sqrt(share)`. Use the resonance's imaginary part, with the sign alternating from note to note. Without that the level rose by 1.6 dB. Each note gathers the noise of 1.9 ear bands (`24.7 + 0.108 f`): its resonance has a peak gain of `sqrt(1.9 * (24.7 + 0.108 f) / (0.008 f * pi / 2))`.
- **Hold.** The notes are held to `min(1, sqrt(took / gave))`, averaged over 1 s. *Took* is the power of the whole band-pass output, and *gave* that of the resonances' sum, both before `share` is applied. (By the signal that the dip really removes, the notes came out at -9.1 dB for 1.2.) Without it a hum on a note came out 5 dB louder.

**Second commit: `web/profiles/ketamine-draft.json`.** Add the entry last in `sound` (after `tinnitus`, line 1259), `standing` "guessed": `music` `[[0,0],[0.5,0],[1,0.6]]`. An entry's seed comes from its place, so one put earlier would change the drone.

## Checks

In a new `web/tests/sound-music.test.mjs`. Break the code once for each of 1 to 5.

| # | Check | Fails if |
|---|---|---|
| 1 | `music` 0 gives today's samples to the bit; so does the draft at 0, 0.25 and 0.5; intensity 0 gives the input. `Music` itself, called with `music` 0, gives its input: break it by dropping `music` from `share`, since the renderer never calls an entry that is off | any byte moves |
| 2 | Pieces of 128, of 2400 and of mixed odd sizes give the whole's samples, at 48,000 and 44,100 | one differs |
| 3 | At 0.6 on a made fan, the effect alone, the notes' mean over four seeds is 0 to 3 dB, and under -8 with `music` 0. The measure is below | outside |
| 4 | The four readings: the change is 60 dB or more under the speech (with the gate held open it was 8) | under 60 |
| 5 | The effect alone moves the level of a second by at most 1 dB, on the fan and on the fan with a hum on a note 11 dB under it (5.0 without the hold) | over 1 dB |
| 6 | Under the guard the loudest 0.4 s is no louder than the input's, on the fan, the three scenes and a song. The renderer's guard makes this so: break it once by passing over the guard. Report the guard's gains with and without the chord (on the room scene the reader saw -1.2 become -4.0 dB, which makes that whole clip quieter). If the guard takes over 1 dB more than today on a page scene, hold the notes' peaks or lower the strength, and say which | louder |
| 7 | Versions 0 to 5 have four or more different first notes; a version twice gives the same samples | fewer, or a difference |
| 8 | On a 10 s clip that has a turn, the effect alone leaves the last 0.05 s as they were | they differ, or there is no turn |
| 9 | `sensorium check` on the ketamine draft names `music` after `page only:`. The Python `apply` with `amount` 0 and `music` 1 returns its input | either does not |

**The measure of 3.** The fan is pink noise through two one-pole low-passes at 1800 Hz and a high-pass at 60 Hz, levelled as the page does. Hann frames of 16384 samples, 4096 apart, at 48,000. A note is the bins within the larger of 3 bins and 1.2 percent of it. The noise is the other bins from 0.88 to 1.136 of it, over 1.8 half-widths from every note. The figure is the note's power above that noise, over the noise in `24.7 + 0.108 f` Hz, as a mean of powers: the first chord from 0.28 to 0.50 of the turn and the second from 0.62 to 0.80.

## Older tests

With the trial in, 12 Python test files and 13 of 14 page test files passed. No browser test was run.

- `web/tests/sound-places.test.mjs`, line 258: the digest `ketamine-draft 1` moves with the second commit. Change that one alone, and say why.
- The count of eleven sound effects stays (`tests/test_sound_files.py`, `tests/test_cli.py`).

## Files

You may change the files named above, `tests/test_auditory_misinterpretation.py`, `tests/test_cli.py`, `tools/ci_seconds.json`, `docs/SOUND.md` (the effect's section, and "Missing: music"), `docs/page/sound.md` and `docs/reports/AU-30.md`. Nothing else.

## Not in this order

The beat. The live microphone, of which the page keeps no sample. Other profiles. A Python version. Any sound file in the repository.

## Report

`docs/reports/AU-30.md`: the checks with figures, what each break did, the cost for a second of sound, CI's run and head SHA, and what is unsure. Say nobody has listened.
