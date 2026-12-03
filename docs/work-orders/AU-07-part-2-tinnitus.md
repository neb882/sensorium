# AU-07: part 2, `tinnitus` (low beds, then DMT's whine into a beating buzz, with crackle)

> **Status 2026-12-03:** written by the lane `lane-sound-dmt`. The main session agreed to the held-tone guard's rule
> and approved this part on 2026-12-03, with the conditions below; the owner said yes to added sound ("Whatever we need
> to do in order to make the final outputs experientially accurate", `docs/PROGRESS.json`). Part 1, the guard, is
> merged into the lane (`sensorium/sound/guard.py`, "The tone step"). Size: one builder run; the weekly meter was 72%.

**Branch:** `au-07-tinnitus`, from `lane-sound-dmt`. **For:** builder (Opus 5.5 at high effort: it adds sound made in
code). Files: `sensorium/sound/effects/tinnitus.py`, `sensorium/sound/__init__.py` and `render.py` (the caps reach the
effect), tests, a test profile and its hashes, drafts, `docs/SOUND.md`, `docs/TESTS.md`, the sentences that count the
built sound effects.

**Why.** `tinnitus` (<https://effectindex.com/effects/tinnitus>) covers ringing, humming, buzzing, roaring, hissing and
clicking with no outside source, low or high. Read `docs/research/sound/report.md`, sections `tinnitus` and "The
substances", DMT: DMT's most reported sound is an onset tone, a whine that rises and turns into a beating buzz, with
crackle (ringing or buzzing in about one report in six, Lawrence et al. 2022; a whine at onset in about half of early
clinical subjects, Strassman et al. 1994 as cited there; the DMT reference: a whine near 3.8 to 4.7 kHz, then a buzz
locked on 118 Hz). `docs/SOUND.md`'s reference table also has low beds: the hum under video 1's lysergamide pattern,
psilocybin's warm low drone, ketamine's deep hollow rumble and video 5's low drone.

## The main session's conditions (binding)

- Every part's level is tied to the clip's own: at its strength's top (1) a part is **20 dB under** the clip's level
  over the 3 seconds before (`clip_level` of `auditory_hallucination.py`, the same measure), and over a clip quieter than
  the guard's quiet level it is 20 dB under `QUIET_LEVEL`. Never above the guard's caps.
- Every part **fades in and out over at least one second**: each strength is slew-limited before use, so it moves by at
  most 1 a second (`s[n] = s[n - 1] + clamp(v[n] - s[n - 1], -1 / rate, 1 / rate)`, from 0 before the clip). So a part
  that is on from the first sample still rises from silence over a second.
- The high parts (the whine, the crackle) stay under the tone step's caps by themselves: the effect reads the caps
  (`Caps`, from `render_sound`, through a new optional field on `SoundContext`, `caps`, `None` when an effect is run
  alone) and holds the high parts' level, before mixing, to half of `held_cap` (6 dB under it). So the tone step's gain
  stays 1.0 on every test profile and draft: test it.
- Measured with `uv run sensorium loudness` (which now checks the tone caps) before anyone listens.

## Do

1. **`sensorium/sound/effects/tinnitus.py`,** name `tinnitus`, sound made in code and added to the clip's own. Plain
   recurrences, a phase that steps by `2 * pi * f / rate` each sample, written out in the docstring as AU-05's is;
   one seed from `self.context.rng`, and every other random number from the whole-number hash of `sensorium/lattice.py`.
   It must be portable to JavaScript within 1e-6 (the page's sound lands after WB-28).
2. **The drone (the low bed, and the buzz).**
   - `drone`, 0 to 1, default 0, a strength.
   - `hum`, 40 to 160 Hz, default 60: its fundamental.
   - `edge`, 0 to 1, default 0: 0 is a soft bed (fundamental and two weak overtones); 1 is a buzz rich in harmonics
     (every harmonic up to 4 kHz at `1 / k` falling, band-limited so none passes 4 kHz).
   - `beat`, 0 to 3 Hz, default 0.5: a second copy that much higher, so the two beat.
   - A profile makes it swell with waves on `drone`.
3. **The whine.**
   - `whine`, 0 to 1, default 0, a strength.
   - `pitch`, 1000 to 8000 Hz, default 1500: where it is. A profile makes it rise by a curve over intensity (with
     `--rise`, it climbs over the clip), so no state is needed.
   - `wobble`, 0 to 100 cents, default 30, and `trill`, 2 to 12 a second, default 6: its pitch wavers (video 1's DMT
     whine wavers 4 to 10 times a second, described by ear).
   - A narrow tone: a sine, with a little band of noise around it if you choose (say so).
4. **The crackle.**
   - `crackle`, 0 to 1, default 0, a strength.
   - `rate`, 1 to 60 a second, default 15: clicks a second, at times from the hash (a Poisson-like spacing), each a short
     burst (2 to 6 ms) of noise high-passed with a one-pole, with random size and side.
5. **A test profile** `tests/profiles/tinnitus.json` with every part rising over intensity, and its sound hashes.
6. **Drafts,** numbered from 20 (the lane's numbers since 2026-12-03), each its newest draft with `tinnitus` added and
   nothing else changed, every figure guessed inside the references:
   - `lsd-20` from `lsd-13`: a soft hum (`drone` up to 0.5, `hum` 55, `edge` 0.1) from intensity 0.6.
   - `psilocybin-20` from `psilocybin-11`: a warm low drone (`drone` up to 0.6, `hum` 70, `edge` 0.15, `beat` 0.3),
     swelling on a wave of 8 seconds, from intensity 0.5.
   - `ketamine-20` from `ketamine-9`: a deep hollow rumble (`drone` up to 0.7, `hum` 45, `edge` 0.3, `beat` 0.8) from
     intensity 0.3.
   - `dmt-21` from `dmt-20`: the onset whine from intensity 0.2, its `pitch` rising from 1500 to 4300 Hz by 0.6, then
     falling away while the buzz (`drone` with `edge` 1, `hum` 118, `beat` 1.5) rises from 0.55 to 1; crackle from 0.3,
     peaking near 0.6; and `auditory-suppression`'s `quieting` raised so the scene is ducked under the buzz at the top
     (video 10 ducks it 13 to 19 dB). Rows in `docs/drafts/README.md`.

## Checks (few)

- Unchanged at its defaults (the very array), repeatable, finite, writes into nothing (`tests/test_sound_effects.py`
  finds it).
- Level: at each part's strength 1 over steady noise, the part alone is 20 dB under the noise's level within 1 dB; over
  silence, 20 dB under `QUIET_LEVEL`. Break the 20 dB (make it 10) and see the test fail.
- Fade: a strength that jumps from 0 to 1 gives a level that takes at least a second to reach the top. Break the slew
  limit and see it fail.
- The whine's frequency is `pitch` within 1 percent (with `wobble` 0), and its wavering swings `wobble` cents at `trill`.
- The tone step: every draft and the test profile over the four test sounds at 44100 and 48000, intensity 0.5 and 1,
  through `render_sound`: `tone_gain` is 1.0. Break the hold to half of `held_cap` and see a case move it.
- Two rates give the same tones in seconds; `CHUNK` (if any) changes nothing.
- The tests of what you touched and the quick ones before a commit; CI runs the whole suite. Read the run on your head
  commit and give its conclusion and SHA.

## Listen (the owner, not you)

`out/au07/tinnitus.mp4`: the pan with the sound AU-06 used (`out/au06/input.mkv` of the lane, or the same made again),
20 seconds, through `dmt-21.json` with `--rise 18` to intensity 1. Then each bed draft at intensity 0.8 for 6 seconds
(`out/au07/beds.mp4`). `uv run sensorium loudness` against the input and `uv run sensorium flash` on each. Give paths and
results. Nobody listens before the guard has passed it.

## Report

`docs/reports/AU-07-part-2.md`, short. The effect in `docs/SOUND.md`, "What is built" (a table for each part, standings:
every figure guessed, the references described), rows in `docs/TESTS.md`, and the counts of built sound effects
corrected in `CLAUDE.md`, `README.md`, `sensorium/sound/__init__.py`, `sensorium/sound/effects/__init__.py`.
