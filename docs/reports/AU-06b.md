# AU-06b: the page plays the lane's sound (report)

Order: `docs/work-orders/AU-06b-the-page-plays-the-lanes-sound.md`. Branch `au-06b-page-port`, from the lane's `9718818`, with
no merge of `origin/main` (the brief said not to). One round. No Python under `sensorium/` changed and no hash under
`tests/golden/` moved. Nobody has listened to anything: every figure below is a measured number.

## What was ported

- `web/lib/sound/guard.js`: the tone step of `sensorium/sound/guard.py`, last, after the peak step. `E` (Butterworth
  high-pass of two poles at 1250 Hz) and `W` (one-pole high-pass at 500 Hz) as the same recurrences, run straight through one
  sample at a time from silence; the 0.4 s and 8 s levels of the loudest single channel on the 5 ms block lines (the 8 s
  level the mean of 20 windows of 80, or the whole clip's mean under 8 seconds); `caps` gives `toneCap` and `heldCap` from
  the input (infinity at 2500 a second or below); the gain line of the smallest need of every window over a block, then
  `E` measured again and one constant trim over the whole clip. `guard` returns `toneGain`. Caps given with three values get
  the floor `TONE_QUIET` for the other two, as the Python's `Caps` does.
- `web/lib/sound/render.js`: every effect gets the caps in its context (`caps: limits`, the Python's `SoundContext.caps`);
  `tinnitus` is registered; the unchanged result carries `toneGain: 1.0`.
- `web/lib/sound/auditory-distortion.js`: the waver, the comb, the echo and the room in the Python's order, each skipped while
  its strength is 0 at every sample (the comb too, now, as in the Python). The comb's arithmetic is unchanged.
- `web/lib/sound/tinnitus.js`: new, line for line with `tinnitus.py`: the slew, the level 20 dB under the clip's level of
  the 3 seconds before (`clipLevel` of the voices' module), the drone with its harmonics, the whine with its wobble, the
  clicks drawn in seconds from the hash with Python's rounding of a half to even and NumPy's pairwise sum, and the hold of
  the whine and the crackle to half of `heldCap`. One seed, from `seeds` or `defaultSeed(place, name)`, as the voices.
- `web/tests/sound_values.py`: the answers carry `tone_gain`; `caps` gives `tone_cap` and `held_cap`, null for infinity.
- `web/tests/sound.test.mjs`: the tone caps in the caps test, and five new tests (`docs/TESTS.md`).
- `web/README.md` ("Sound") and `docs/TESTS.md`.

The page's words: every effect of `web/sound-effects.json` now has a module, so nothing of the lane's is refused. The one
draft still refused is `dph-datura-12`, for `recorded` (AU-08, not the lane's), with the words it had. `web/sound-effects.json`
already held `tinnitus` and its title, so it was not written again.

## Verified (commands run on this branch)

| Check | Command | Result |
|---|---|---|
| The page's sound tests | `node --test web/tests/sound.test.mjs` | 16 pass, 0 fail |
| The page plays the sound | `node --test web/tests/sound-page.test.mjs` | 12 pass, 0 fail |
| The quick Python tests | `uv run pytest -q tests/test_effects.py tests/test_profile.py tests/test_render.py tests/test_golden.py tests/test_web_manifest.py tests/test_readme.py tests/test_rules.py tests/test_progress.py` | all pass |
| The sound Python tests | `uv run pytest -q tests/test_sound*.py tests/test_tinnitus.py` | all pass (586 tests, by the dots) |

The two tests the order said fail on this branch before the port (the guard, the voices) failed before it and pass after.
The third it named, the list of sound effects, passed before the port: `web/sound-effects.json` already held `tinnitus`.

### The largest difference from the Python, measured in `tests/sound.test.mjs`

| What | Largest difference, sample for sample |
|---|---|
| `auditory-distortion`, all four parts (`tests/profiles/distortion.json`) | 7.9e-15 |
| `tinnitus` (`tests/profiles/tinnitus.json`) | 1.1e-16 |
| psilocybin-20 draft (distortion's four parts and tinnitus) | 2.1e-14 |
| dmt-21 draft (distortion, suppression, tinnitus) | 5.9e-15 |
| The guard where the tone step acts (six cases) | 8.3e-17; the tone gain equal or 1 part in 10^16 apart |

Over a sweep, noise, clicks (one channel) and silence at 44100 and 48000, intensities 0.5 and 1, with the Python's seeds. The
level, peak and tone gains agree within 1e-9. The tone step acted on none of these renders (its gain stayed 1.0, as the
Python's own tests say for these profiles); it is held where it acts by the guard cases.

### Breaks, each put back with `git checkout` and run with `PYTHONDONTWRITEBYTECODE=1`

| Break | Test that failed |
|---|---|
| The trim computed but not applied (`guard.js`) | the tone step test: "6 kHz tone over low noise at 48000: the high band's 0.4 s level 0.015526951180363352 is over the tone cap 0.015526951179907777" |
| The tone caps not taken from the input (`...toneCaps(reference, rate)` taken out of `caps`) | the caps test, the tone step test, and the lane's render test (0.17 from the Python) |
| The held cap not taken from the input (`heldCap: floor`) | the caps test ("sweep at 44100: heldCap 0.035 against 0.115") and the tone step test |
| The caps not handed to effects (`render.js`) | the lane's render test: "clicks at 44100 through tinnitus.json at 1: the page is 0.0066 from the Python" |
| Tinnitus ignoring its seed | "tinnitus is the same for the same seed and differs for another": "another seed, other clicks" |

The trim acts by little: measured, 3e-11 for the held 6 kHz tone, about 3e-7 at 48000 and 2e-8 at 44100 for the burst case
(the largest of the cases tried). The test that catches its loss compares the band with the cap with a slack of 1e-12.

### The tone step's time in the page's worker

60 seconds of stereo at 48000, quiet noise, and the same with a 6 kHz tone where the tone step acts. Measured in a module
worker of the tests' Chromium (HeadlessChrome 158) on the shared four-core machine, three runs, against `guard.js` as it was
at `9718818`:

| Step | With the tone step | Without it (before) |
|---|---|---|
| `caps` | 101 to 127 ms | 39 to 45 ms |
| `guard`, the tone step finds nothing | 157 to 175 ms | 92 to 115 ms |
| `guard`, the tone step acts (with the level step) | 226 to 265 ms | 103 to 130 ms |

So the tone step adds about 60 ms to the caps and 60 to 135 ms to the guard. In node, in `tests/sound.test.mjs`: caps 93 to
114 ms, guard 154 to 169 ms and 216 to 245 ms. The whole track through ketamine-7 (60 s of stereo at 48000) took 1.2 to
1.3 s in node with the tone step in the guard.

## Not verified

- CI: see the hand-back for the run on the head commit.
- The browser tests other than `sound-page.test.mjs` were not run here (CI runs them).
- Nobody has listened to any of it.

## Found, not mended: the crossfade and the tone step

`web/lib/sound/compose.js` guards only 0.5 seconds before a change of track and 1 second after it, and its text says that
gives the guard of the whole to rounding. With the tone step that holds for the level and peak steps but not for the tone
step: an 8-second window of the high band that straddles the change is not seen by a stretch of 1.5 seconds, and the tone
step's constant trim, if it acted, would fall on the stretch alone and make a step in gain at its edges. Measured once in
node (a scratch script, not committed): a reference of a 110 Hz tone, quiet noise and a 0.4 s burst of highs (tone cap 0.029,
held cap 0.012); two tracks, each with a 6 kHz tone at 1.1 times the held cap for 5.5 seconds on its own side of the change
at 7 s of 14, each guarded alone; the crossfade's samples were 0.034 from the guard of the whole, and its high band had an
8-second window 1.10 times the held cap (0.8 dB over). The level and peak caps held. `compose.js` was not in the order's
files, so it is unchanged; `web/README.md` says so. The crossfades of `tests/sound.test.mjs` still equal the guard of the
whole within 1e-12.
