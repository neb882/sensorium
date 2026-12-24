# AU-26: each profile has a sound of its own

> **Status 2026-12-24:** built and merged into the session branch. Nobody has listened to it. What it measured is in `docs/reports/`.

**Branch:** `au-26`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the checks pass or the time is out.

## Decides

With the eyes shut, a person should be able to tell LSD from psilocybin and psilocybin from ketamine, and hear the deliriant's
heart on a phone. Today they cannot (measured on 2026-12-23 and 2026-12-24, `docs/reports/AU-25.md` and a survey of the sound):

- LSD changes the hillside's sound by 1.5 dB a third of an octave at intensity 1, psilocybin by 2.0. Ketamine changes it by 5.2.
- The LSD draft has no swell at all, though the reference's sound and picture swell together. Ketamine's swell runs three times
  as fast as the reference's.
- The hums of LSD and psilocybin sit at 55 and 70 Hz, where a phone's speaker plays nothing.
- The heartbeat is a thump under 150 Hz, and it and the knocks take their size from a sound that has already been muffled, 8 to 14
  dB down.

The bar for this order is the second model's measurement of video 1, `docs/REFERENCES.md`, "The reference sound, measured by a
second model". It is one maker's clip, described by a model: "guessed" stays on every figure taken from it.

## Files

May touch: `sensorium/sound/effects/tinnitus.py`, `heartbeat.py` and `knocks.py`; `web/lib/sound/tinnitus.js`, `heartbeat.js`,
`knocks.js` and `modal.js`; the `sound` lists, and nothing else, of `web/profiles/lsd-draft.json`, `psilocybin-draft.json`,
`ketamine-draft.json` and `deliriants-draft.json`; `web/sound-effects.json` (written by the command, never by hand); the tests that
cover these, `web/tests/sound-places.test.mjs` (its `BEFORE` digests move for these four drafts), `tests/test_knocks_and_heartbeat.py` and
`tests/test_draft_bars.py` among them; in `lsd-draft.json` also the `phase` of the two waves of 2.4 seconds in the picture's list (part 4);
`tools/scene_sounds.mjs`; `docs/SOUND.md`, `docs/page/sound.md`; `docs/reports/AU-26.md`.

Must not touch: anything else in the pictures' lists of any draft, `guard.py` and `guard.js`, the DMT draft, the voices (their level is the owner's
word), the room's tail (the owner's word: kept), `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Build

1. **Knocks and the heart take their size from the input.** `reference(sound, rate)` reads the sound the effect is handed. It reads
   `source` instead, the sound before the profile's first sound effect, which both renderers hand every effect and `tinnitus`
   already uses. Run alone, the sound handed in stands for it. In the Python and in the page, at the two calls in `apply`.
   `web/lib/sound/stream.js` needs no change: it already takes the reference from the raw room.
2. **The heart has a soft upper part.** Each lub and each dub gets a short, dull knock above the thump, so that a small speaker
   plays something: energy between 180 and 500 Hz, falling away within about 60 ms, made from numbers as the rest is. At 1 the part
   of a beat above 250 Hz stands 14 to 20 dB under the whole beat. It must not click or ring like a note.
   The test that nothing of the heart lies above 250 Hz is rewritten to hold these figures; the test of its largest sample (0.089 to 0.1)
   stays, so the new part counts in `unit`.
3. **`hum` may lie higher.** Its range is 40 to 160 Hz and becomes 40 to 700. Where the hum's harmonics would pass the top the
   module already fades at (`TOP_FADE`), nothing new is needed. Check that a hum that moves (a curve with `waves`) glides, with no
   click and no jump in phase.
4. **LSD.** Echoes: `gap` 178, `repeats` 0.47 (6.5 dB a copy), `echo` up enough for check 2. `follow` tops at 0.4 in place of 0.8, so
   that a sudden sound no longer wipes the comb and the echoes for seconds. A `pulse` in step with the picture: the draft's `drifting`
   swells once in 2.4 seconds, so `pace` is 1 / 2.4, tied the way DR-13 tied psilocybin's (`docs/LOG.md`, 2026-12-22, and `tests/test_draft_bars.py`, about line 107). The
   pulse starts at a loud crest, so the two waves of 2.4 seconds (`drifting.amount`, `symmetrical-texture-repetition.solidity`) take
   `phase` 0.25 in place of 0. The test takes LSD in for its waves of 2.4 seconds and not for those of 2.1. The pulse is above 0 wherever
   such a wave has any depth, and reaches about 0.5 at 1: the guard flattens a smaller one. The hum moves between 240 and 425 Hz, slowly (20 seconds or longer from end to end), airy and not a
   clean tone (`beat`, a low `edge`), with `drone` raised for check 4. `keep` rises so that the sound as a whole does not drop.
5. **Psilocybin.** Echoes: `gap` 300, `repeats` 0.5, with `echo` up or `follow` down for check 2. A longer, wider wash than LSD's. The drone glides between about 210 and 420 Hz, a
   turn in 40 seconds or longer. The pulse and its pace stay exactly as they are.
6. **Ketamine.** `pulse` at `pace` 1 / 2.6. Its drone stays at 45 Hz with enough `edge` that some of it lies above 150 Hz. No echoes: the
   reference has none, a smooth cavernous wash.
7. **Deliriants.** Only what parts 1 and 2 change, and `amount` of the two set again so that check 5 holds.

Each changed entry says in its `source` what changed, the date, and "Guessed; nobody has listened to it".

## Checks

All on `sceneSound` of the three scenes (`web/lib/sound/scenes.js`), levelled as the page does, 44,100 a second, version 0.

1. `node tools/scene_sounds.mjs` before and after, both tables in the report. LSD at 1 on the hillside is at least 2.2 dB, and
   psilocybin at 1 at least 2.0. (The reader's trials: 2.9 is the most psilocybin can reach, with everything at its top.)
2. **Echoes.** In the band of the hillside's calls (2.0 to 2.6 kHz), the call at 2.0 s is followed at `gap` by a copy whose peak stands
   6 to 14 dB under the call's peak, on LSD and on psilocybin at 1. (LSD's gap is shorter than the call, so peaks are what can be read.) The copies of the two drafts do not stand at the same times.
3. **Swell.** Over 10 seconds of steady noise at the scenes' level, the loudness at 1 rises and falls by 3 dB or more, LSD and ketamine:
   from top to bottom of the envelope's component at the pace asked for.
4. **Hums.** At 1 the hum of LSD and of psilocybin stands 15 to 22 dB under the rendered output on the hillside, with most of its
   energy above 200 Hz. The hum is that render less one with `drone` at 0. At 0.25 there is none.
5. **The heart and the knocks.** At 1 on the bedroom, a beat's loudest tenth of a second stands above the muffled room beside it, a
   knock's does too, and both are louder at 1 than at 0.5. A sound is taken alone by the same render with its `amount` at 0, not by removing
   its entry, which would change the seeds of the ones after it. A test for `source` fails with the old reference.
6. **Told apart.** By the tool's own measure between two outputs at 1 on the hillside, with the first-named as its reference, LSD and
   psilocybin differ by at least 2.9 dB (2.45 today), and neither differs from ketamine by less than today (5.5 and 5.2).
7. **Small speakers.** Left and right added together lose at most 3 dB more than the input loses the same way.
8. **Loudness.** The guard's tests pass for all five drafts on all three scenes, and at 1 no draft is more than 3 dB quieter than it is
   today. At intensity 0 the sound is the input, exactly.
9. The page's knocks, heart and hum equal the Python's, as today. A hash in `tests/golden/` changes only for the profiles that hold one
   of these three, in a commit that says why.
10. Each new test is seen to fail with the change it covers taken out, with `PYTHONDONTWRITEBYTECODE=1`. The report says so in a table.
11. The time to make a track, `renderSound` on `room(48000, 30, 2)` at 1, the best of three runs before and after, grows by no more than a
    tenth for any draft.

Look at a spectrogram of each scene before and after for LSD, psilocybin and ketamine at 1 and describe in the report what is seen.
`docs/reports/AU-26/spectrograms.jpg` holds them on one sheet. No sound file is committed.

## Not in this order

The DMT whine, the deliriant's ringing bursts, the sound with the eyes held closed, and the jump in loudness when a profile is changed.
