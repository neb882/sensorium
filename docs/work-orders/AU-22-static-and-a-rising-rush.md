# AU-22: `static`, a band of noise that comes in bursts or rides the slider

> **Status 2026-12-07:** written by the main session, then read by a reader the same day: its findings are written in. Not started.
> **2026-12-07:** for a builder. One sound effect, in the Python and in the page. No draft in `web/profiles/` changes.
> A short report with the two listening sheets the checks ask for.

**Branch:** `au-22`, from the commit this order is on. (AU-21 is kept for sound out for headphones, not written yet.)

**Why.** Two things the references' sound has and no built effect can make:

- **Bursts of static in the deliriant references.** Video 4's sound is distant voices and then about 6 seconds of
  harsh static, on a loop of about 39 seconds (`docs/REFERENCES.md`, about line 479; described and measured). Its
  static is at full scale with its peaks cut off flat. This effect is built to that sound's shape and never to its
  level: the loudness guard holds every output under the input's loudest moment. `tinnitus`'s `crackle` is separate
  clicks a few milliseconds long and cannot be made continuous.
- **A rush that climbs on the way into the top of DMT.** A whine or a roar rises 8 to 12 dB into the passage
  (`docs/REFERENCES.md`, "Clips that show a way into the top of DMT"; described by a second model), and a thin tone
  holds or climbs ("The sound at the top of DMT in three references"). The second model heard the roar as a
  wind-like noise whose pitch climbs (reply 044, part D, design 4,
  `docs/exchange/044-tune-and-design-the-five-drafts.reply.md`).

The second model proposed one effect for both. Its design is a proposal and not evidence. This order takes its shape
and drops its sweep by a clock: a band that climbs does so by its curves over the slider, so the rush belongs to the
come-up and not to a timer.

## What it does

A new sound effect `static`. A plain name: the Effect Index has no entry for it, so it is marked as the other plain
sound effects are (see how `knocks` and `heartbeat` say so) and says what it is built to. It needs a `title` (at most
five words, capitalised, no full stop, unlike every other: `tests/test_sound_effects.py`).

It adds noise to the clip's sound: white noise passed through a band between two frequencies. Every figure below is
guessed.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `amount` | 0 to 1 | 0 | How loud the noise is beside the clip's own sound. At 0 the effect is off and the sound is handed on unchanged. The strength parameter. |
| `low` | 100 to 4000 Hz | 800 | The band's lower edge. |
| `high` | 400 to 8000 Hz | 4000 | The band's upper edge. Where it is not above `low` by at least a third of an octave it is held there. |
| `every` | 0 to 120 s | 0 | The mean time from one burst's start to the next. At exactly 0 the noise is continuous. |
| `hold` | 0.5 to 12 s | 4 | How long a burst lasts, its fades included. |
| `grit` | 0 to 1 | 0.3 | How rough the noise is: at 0 smooth hiss, at 1 the noise's level jumps to a new height about 30 times a second, as a badly tuned radio's does. |
| `width` | 0 to 1 | 0.7 | How different the left and right noise are. At 0 the same in both ears. |

- **The noise** at sample `n` of a channel is the whole-number hash both sides share (`sensorium/lattice.py`'s
  `height`, `web/lib/hash.js`'s `grainHash`, as `tinnitus` draws its crackle), with one `seed` taken from the effect's
  stream (`self.context.rng`, exactly one number, as `knocks.py` about line 220). No Fourier transform: the
  JavaScript must repeat the arithmetic (`tinnitus.py` about line 99 says why).
- **The band** is a high-pass at `low` and a low-pass at `high`, each of at least three poles (18 dB an octave), run
  as a recurrence with its state carried. The values of a profile reach a sound effect as one number a sample
  (`sound_values`, `sensorium/sound/render.py`). The filter's coefficients are worked out again from `low` and `high`
  at every sample, or every block of at most 5 milliseconds with the state carried across blocks, whichever passes
  check 4. Reuse `sensorium/sound/modal.py`'s recurrence where it fits.
- **The level.** The noise after the band is scaled to a stated size whatever the band's width: the band's power
  gain is worked out from its edges and divided out (as `tinnitus.py` divides by its own). At `amount` 1 its RMS is
  6 dB under `max(clip_level(source), QUIET_LEVEL)`, read as `auditory-hallucination` reads it (AU-19): the RMS of
  the input before the profile's first sound effect over the 3 seconds before, floored at -30 dB of full scale
  (`context.source`, or the sound handed in when the effect is run alone). Below 1 it is `amount` times that. So
  over a quiet clip the noise is quiet, and over a silent clip it is at the floor, as the other added sounds are.
  [At the clip's own RMS the noise's peaks pass the clip's loudest sample and the guard ducks everything by 3 to 9
  dB through a burst: the reader's run. 6 dB under is the main session's guess at loud without that.]
- **`grit`** multiplies the noise by a level that jumps to a new height (from the hash) every thirtieth of a second,
  each jump smoothed over 2 milliseconds, scaled so the product's mean square is unchanged. At 0 the level is 1.
- **Bursts.** Only `every` exactly 0 is continuous. Above 0, `every` under `hold + 0.5` is read as `hold + 0.5`, so
  bursts never overlap. The first burst starts at `u * every` (`u` from the hash, 0 to 1); each next one starts
  `hold + 0.5 + (every - hold - 0.5) * g` seconds after the last one's start, with `g` a gamma of shape 2 and mean 1
  from the hash (as `knocks.py` about line 97 places its knocks). `every` and `hold` are read at a burst's start;
  `amount`, `low` and `high` are followed through it. A burst fades in and out over a quarter of a second, a raised
  cosine, applied after the filter, so that between bursts the added sound is exactly 0. A burst the clip's end cuts
  is cut.
- **Width.** Left is noise `n1` and right is `((1 - w) * n1 + w * n2) / sqrt((1 - w)**2 + w**2)`, with `n1` and `n2`
  from the hash with channel 0 and 1. The class has `widens = True` (as `orbit`): for a mono clip it returns two
  channels if `width` is above 0 at any sample while the effect is on, and one channel if `width` is 0 at every
  sample. With more than two channels every channel gets `n1` (as `tinnitus` adds to every channel).
- **Repeatable:** the same samples, profile, intensity, seed and rate give the same output, in the Python to the
  bit.
- **The loudness guard** runs over it as over every changed sound. Nothing in this effect turns it off or works
  round it.

It is built in `sensorium/sound/effects/static.py` and `web/lib/sound/static.js` (imported into the `MODULES` list
of `web/lib/sound/render.js` under a binding that is not the word `static`). `web/sound-effects.json` is written
again by `uv run sensorium effects --sound --json --output web/sound-effects.json`. `web/effects.json` never holds a
sound effect.

**Eleven, where the code and tests say ten.** The reader found these; `grep -rn "ten " --include=*.py --include=*.md`
finds any it missed: `tests/test_sound_render.py` (`BUILT`, about line 173, and its docstring),
`tests/test_sound_files.py` (the name lists about lines 565 to 584, a ten-way unpack, and the `render --help` text
about line 750, which must match `sensorium/cli.py` about line 571), `tests/test_cli.py` about line 644 (the
`effects --sound` help, `sensorium/cli.py` about line 594), `tests/test_readme.py` about line 85 (the README's "ten
sound effects are built"), `README.md`, `docs/SOUND.md`, `sensorium/sound/__init__.py`'s docstring, and `CLAUDE.md`
("nine of the ten" becomes "nine of the eleven": no draft uses the new one).

## Checks

Python tests in a new file `tests/test_static.py`, on the effect alone and before the guard unless a check says
otherwise (a `SoundContext` with no caps, as `make()` in `tests/test_knocks_and_heartbeat.py` builds one). Test
sounds from `sensorium/sound/synth.py`.

1. **Off at 0:** at `amount` 0, and at intensity 0 in a profile, the output is the input to the bit. Break check
   (intensity 0): make the effect add noise at `amount` 0, and the test must fail.
2. **Repeatable:** two renders are equal to the bit; another seed gives other burst times; the effect takes exactly
   one number from its stream. Break check: take a second number, and the test must fail.
3. **It is noise in the band and not clicks:** continuous, `low` 800, `high` 3000, `grit` 0, 20 seconds: of the
   added sound (output minus input), at least 90 percent of the energy lies between 600 and 4000 Hz, and its crest
   factor (peak over RMS) is under 16 dB.
4. **The band moves:** `low` and `high` each rising by two octaves in a straight line over 6 seconds (arrays handed
   to the effect, `amount` held at 1): the added sound's spectral centroid in the last second is at least an octave
   above the first second's; its RMS in the last second is within 2 dB of the first second's; and its largest
   sample-to-sample difference is at most 1.2 times that of the added sound with the same seed and the band held at
   its end values.
5. **Bursts:** `every` 10, `hold` 4 over 60 seconds, for each of 20 seeds: between 3 and 9 bursts, none overlapping,
   each burst that ends before the clip does within a quarter of a second of `hold` long, the added sound exactly 0
   between them, and the first and last 10 milliseconds of each burst under a tenth of that burst's peak. And
   `every` 3 with `hold` 4 gives bursts that do not overlap.
6. **The level follows the clip:** at `amount` 1, continuous, on a steady clip with RMS near -25 dB and on one near
   -10 dB, the added sound's RMS is 6 dB under the clip's RMS, within 2 dB; over silence it is 6 dB under -30 dB of
   full scale, within 2 dB. With `low` 800 and `high` 1600, and with 400 and 6400, the same (the width of the band
   does not change the level).
7. **The guard holds.** Break check (loudness): through `render_sound` with `amount` 1 on the loudest test sound,
   the output's loudest moment and levels are not above the input's caps; with the guard taken out of the path the
   same test fails.
8. **Width:** at `width` 0 the two channels' added sound is equal and a mono clip stays mono; at 1 the correlation
   of the two channels' added sound is under 0.3; a mono clip with `width` 0.7 comes out with two channels.
9. **The page equals the Python:** two new test profiles in `tests/profiles/`, `static-bursts.json` (`every` 12,
   `hold` 5, 800 to 4000 Hz, `grit` 0.5) and `static-rush.json` (continuous, `low` climbing from 300 to 1500 Hz and
   `high` from 600 to 3000 Hz along the slider), join the list of `web/tests/sound.test.mjs`'s test about line 509
   and are held within 1e-6 on every sample with the Python's seed. Each new file in `tests/profiles/` also needs
   `tests/golden/<name>.json` (pictures, `SENSORIUM_UPDATE_GOLDEN=<name>`), `tests/golden/sound/<name>.json`, and a
   place in `tests/test_sound_render.py`'s list about lines 726 to 739. Say in the commit that adds the hashes what
   the sheets of check 10 showed.
10. **Two listening sheets.** Make each input video with `sensorium.io.write_video(..., sound_samples=...)` from a
    synthetic scene (`uv run sensorium synth scene`) and a `synth` sound of amplitude 0.1: 40 seconds for the
    bursts, 12 seconds for the rush. Render the bursts at intensity 1 and the rush with `--rise 10`. Run
    `uv run sensorium inspect` on each against its input and commit the sheets as `docs/reports/AU-22/bursts.jpg`
    and `rush.jpg` (each under 400,000 bytes). Open them. Say in the report what the spectrograms show, the figures
    `uv run sensorium loudness` printed, and the guard's three gains for each render (level, peak and tone: the
    reader's run had the step for held high tones take a silent clip's noise down by 10 dB).

Documents: `docs/SOUND.md` (eleven built, the new effect's section with its standing: guessed, built to the
references named above), `docs/TESTS.md` rows, `README.md`, `CLAUDE.md`, `web/README.md`'s "Sound" section.
`docs/PROGRESS.json`, `docs/PLAN.md` and `docs/LOG.md` are the main session's: leave them. Run the quick tests, the
sound tests and the page's sound test files before the commit; CI runs the rest.

## Not in this order

- No draft uses it. The main session adds it to the deliriant and DMT drafts after reading the sheets, at the end of
  each draft's `sound` list.
- Voice-like sweeps (a resonant pair of peaks gliding): not built yet.
