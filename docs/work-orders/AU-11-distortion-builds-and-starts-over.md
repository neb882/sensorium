# AU-11: auditory distortion builds, and starts over when a sound changes

> **Status 2026-12-03:** written by the lane `lane-sound-dmt`; the id was given by the main session on 2026-12-03. Not
> read by `sn-reader`: every part's mix stays a mix of past input samples with weights none below 0 adding to at most 1.

**Branch:** `au-07b-and-au-11`, after AU-07b on the same branch. **For:** builder (Opus 5.5 at high effort). Python and
the page.

**Why.** The Effect Index's entry for `auditory-distortion` says the distortion falls back to nothing when the source of
a sound stops or changes, and then builds again (`docs/SOUND.md`, "Distortion starts over"; `docs/research/sound/
report.md`, `auditory-distortion` and "The five builds that would add most"). Every part of the effect now holds its
strength steady whatever the sound does.

## Do

1. **In `sensorium/sound/effects/auditory_distortion.py`,** one envelope `e[n]`, 0 to 1, shared by the four parts, that
   scales each part's strength (`mix`, `echo`, `room`; and for the waver, `waver` in cents):
   `strength_used = strength * (1 - follow + follow * e[n])`.
   - `follow`, 0 to 1, default 0: how much the parts follow the envelope. At 0 nothing changes and no hash moves. Not a
     strength (it switches nothing on by itself).
   - `build`, 0.5 to 10 seconds, default 3: after a change, `e` rises from 0 toward 1 as `1 - exp(-t / build)`.
   - `jump`, 3 to 20 dB, default 8: what counts as a change. The input's level in three bands (one-pole splits at 300
     and 2500 Hz, all channels together, over 5 ms blocks of the guard's length) is compared with its own slow average
     (a one-pole over 1 second); a band whose level rises above that average by `jump` dB, or a fall of the whole level
     below it by `jump` dB (the source stopped), is a change.
   - On a change `e` falls to 0 over 30 ms (a straight line, not a step), then builds again.
   - Worked on the part's input, block by block, as plain recurrences written in the docstring, portable within 1e-6.
2. **The page's version** in `web/lib/sound/auditory-distortion.js`, held to the Python within 1e-6.
3. **Drafts,** from 21 on (the lane's numbers): `psilocybin-21` from `psilocybin-20` and `dmt-22` from `dmt-21`, each
   with `follow` from 0 at intensity 0.3 to 0.8 at 1, `build` 3, `jump` 8, nothing else changed. Rows in
   `docs/drafts/README.md`. Guessed.

## Checks

- At `follow` 0 the bits are unchanged (the hashes of `comb.json` and `distortion.json` hold).
- A steady noise that steps up 12 dB at 5 seconds: `e` falls to 0 within 35 ms of the step and is back to 63 percent
  `build` seconds later, within 5 percent. A steady noise with no step: `e` reaches 1 and stays.
- Loudness: through `render_sound` with `follow` 1 over the test sounds and over noise that steps every second, both of
  the guard's gains are 1.0 and the tone step's too. Break the 30 ms fall (make it a step) and see a test about the
  envelope fail.
- The page within 1e-6. The tests of what you touched and the quick ones; CI on the head.

## Report

`docs/reports/AU-11.md`, short. `docs/SOUND.md` ("What is built", `auditory-distortion`: the envelope, and the sentence
"Distortion starts over" no longer says not built yet).
