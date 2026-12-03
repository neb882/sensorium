# AU-06: the rest of auditory distortion (an echo, a distant room, a wavering pitch)

> **Status 2026-12-03:** written by the lane `lane-sound-dmt` under `docs/PIPELINE.md`, "Working fast". Not read by
> `sn-reader`: the loudness guard is not changed, and every changed sound still passes through it.

**Branch:** `au-06-distortion-parts`, from `lane-sound-dmt`. **For:** builder (Opus 5.5 at high effort: it changes
how a sound is computed). Files: `sensorium/sound/effects/auditory_distortion.py`, its tests, a test profile and its
hashes, `docs/SOUND.md`, `docs/TESTS.md`, and the sentences that count the built parts.

**Why.** `auditory-distortion` (<https://effectindex.com/effects/auditory-distortion>) has one part built, the swept
comb (AU-04). The entry also names echoes that trail after sounds and pitch that wavers, and the first reference
video's psilocybin and ketamine states are described with echoes 150 to 350 ms apart fed back 35 to 50 percent, a
reverb that takes 2 to 4 seconds to die, a distant-room reverb, and pitch that wavers 15 to 40 cents either way 0.3
to 0.8 times a second (`docs/SOUND.md`, "Figures the description gives for video 1", described by ear). A builder on
`wb-28-sound` is porting the sound effects to the page as pure JavaScript held to the Python within 1e-6, so every
line here must be portable: plain recurrences, no NumPy filter routines, no FFT.

## Do

1. **Three more parts in `sensorium/sound/effects/auditory_distortion.py`,** in the same effect (one Effect Index
   entry, one name), each with its own strength. Every new parameter's default leaves its part off, so the comb's
   behaviour and the hashes of `tests/golden/sound/comb.json` do not move. The order of the parts, fixed: waver,
   comb, echo, room. A part whose strength is at its default at every sample is skipped and changes no bit. With
   every strength at its default the effect returns the very array (`SoundEffect.off` already reads every
   strength parameter).
2. **Waver** (wavering pitch). The sound is read through a delay that swings slowly, so its pitch rises and falls.
   - `waver`, 0 to 60 cents, default 0, a strength: the largest change of pitch either way.
   - `pace`, 0.1 to 2 a second, default 0.5, steady: swings a second.
   - The delay in seconds is `depth * (1 + sin(2 * pi * pace * t))` with
     `depth = (2 ** (waver / 1200) - 1) / (2 * pi * pace)`, read by a straight-line mix of the two samples beside
     it (zeros before the clip). The output is that read alone, not mixed with the input: a mix would be a chorus,
     not a waver. Write the cents-to-depth arithmetic in the docstring and test it: a steady tone comes out with
     its frequency rising at most by `waver` cents within 1 cent, at 44100 and 48000. (The fall is a little
     larger: `1200 * log2(2 - 2 ** (waver / 1200))`, about 62 cents at 60. Say so in the docstring.)
3. **Echo.** Copies of the sound trail after it, each quieter.
   - `echo`, 0 to 1, default 0, a strength: the share of the echoed copy in the output.
   - `gap`, 50 to 600 ms, default 250: the time between echoes.
   - `repeats`, 0 to 0.8, default 0.4: how much of each echo comes round again.
   - `e[n] = (1 - repeats) * x[n - D] + repeats * e[n - D]`, `D` the gap in samples (straight-line read between
     samples), `y = (1 - echo) * x + echo * e`. Weights none below 0 adding to at most 1, as the comb's, so no
     sample is larger than the input's largest.
4. **Room** (a distant room). The sound is smeared into a long, dull tail, as heard from across a hall.
   - `room`, 0 to 1, default 0, a strength: the share of the room's sound in the output.
   - `decay`, 0.5 to 6 seconds, default 2.5: the time the tail takes to fall by 60 dB.
   - `damping`, 0 to 1, default 0.5: how much faster the high notes die than the low (a one-pole average inside
     each loop).
   - Built as eight feedback combs in parallel, each with a one-pole average in its loop, averaged. Delays fixed in
     milliseconds (25.3, 26.9, 29.0, 30.7, 32.2, 33.8, 35.3, 36.7; the second channel each 0.52 ms longer), rounded
     to whole samples at the clip's rate. Each comb's loop gain is `g = 10 ** (-3 * D / (decay * rate))` and it takes
     `1 - g` of the input, so each comb, and their average, is a mix of past input samples with weights none below
     0 adding to at most 1. No all-pass stage: it would break that bound. A mono clip uses the first channel's
     delays; a clip of more than two channels repeats the pair.
   - `y = (1 - room) * x + room * r`.
5. **No randomness.** None of the parts takes random numbers. If you find one needs some, stop and say so in the
   report instead: it would take one seed from `self.context.rng` and then the whole-number hash of
   `sensorium/lattice.py`, never NumPy's generator per sample.
6. **The docstring** gives each part's recurrence, as it does for the comb now, and says the entry is built in four
   parts. `summary` changes to name all four.
7. **A test profile,** `tests/profiles/distortion.json`: no picture effect, all four parts rising over intensity to
   middling settings inside the video 1 figures above (comb as `comb.json`, waver up to 30 cents at 0.5 a second,
   echo up to 0.4 at 250 ms with repeats 0.45, room up to 0.4 with decay 3). Its hashes in `tests/golden/` and
   `tests/golden/sound/`, as `comb.json` has. Let it through the test in `tests/test_sound_render.py` that names the
   profiles allowed `sound` entries.

## Checks (few)

- Unchanged at its defaults (the very array), repeatable, finite, writes into nothing: `tests/test_sound_effects.py`
  finds the new parameters by itself. Each part alone at a non-zero strength changes the sound, and with that part's
  strength at 0 the bits are those of the comb alone (the hashes of `comb.json` hold).
- Waver: the pitch swing of a steady tone, as above.
- Echo: a single click comes out followed by clicks `gap` apart, each `repeats` times the one before, the first
  `echo * (1 - repeats)` of the click (within 1 in 1000, at both rates).
- Room: a click's tail falls by 60 dB in `decay` seconds within 15 percent (measured on the level of 50 ms windows),
  at both rates; with `damping` 1 the tail's energy above 4 kHz falls faster than below 1 kHz.
- Loudness, each part alone at the top of its strength and all four together, on the four test sounds at 44100 and
  48000: before the guard no sample is larger than the input's largest and no window is louder than the guard's caps;
  through `render_sound` both gains are 1.0. Break the `1 - repeats` scale of the echo and the `1 - g` scale of the
  room, one at a time, and see the bound test fail (it guards loudness, so it is proven by a break, with
  `PYTHONDONTWRITEBYTECODE=1`).
- The size of a piece (`CHUNK`) changes nothing, with every part on.
- The tests of what you touched and the quick ones before a commit (`CLAUDE.md`, "Checks"); CI runs the whole suite.
  Read the run on your head commit and give its conclusion and SHA.

## Listen (the owner, not you)

Make `out/au06/parts.mkv` and `out/au06/parts.mp4`: 20 seconds of picture (`pan()` of
`tests/test_visual_acuity_enhancement.py`, written as a clip at 24 a second and played on to 20 seconds, or any
counted clip) with the sound AU-04 used (`sensorium/sound/synth.py` noise with rising sweeps every 0.7 s, at 48000).
Seconds 0 to 4 unchanged, then 4 seconds of each part alone at the top of `distortion.json` (waver, echo, room),
then 4 seconds of all four together. Each must pass `uv run sensorium loudness FILE --against INPUT`, and the
picture must be counted with `uv run sensorium flash`. Give the paths, the loudness and flash results in the report
and your final message. Nobody listens before the guard has passed it.

## Report

`docs/reports/AU-06.md`, short: what was built, the checks with results, the guard's gains for each part, the
breaks, and what was measured and not held. Add the parts to `docs/SOUND.md`, "What is built" (a parameter table for
each part, with standings: every figure guessed), a row in `docs/TESTS.md` for each new test file, and correct the
sentences in `CLAUDE.md`, `README.md`, `sensorium/sound/__init__.py` and the CLI help that say only the comb of
`auditory-distortion` is built. Do not add `sound` to any draft: the lane does that when this merges.
