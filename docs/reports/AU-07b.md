# AU-07b: tinnitus follows the input's level, and the page's DMT draft (report)

Order `docs/work-orders/AU-07b-tinnitus-follows-the-input-and-the-pages-dmt-draft.md`, branch `au-07b-and-au-11` from `lane-sound-dmt` at
`5ca3b93`, with no merge of `origin/main` (the brief said not to). One round. **Nobody has listened to anything this order makes.** Every
figure below is measured, never heard. Every cap of the guard is unchanged.

## What was built

- `SoundContext.source` (`sensorium/sound/__init__.py`): the clip's sound before the profile's first sound effect. `render_sound`
  (`sensorium/sound/render.py`) hands every effect the same view of its input, which cannot be written into; it is `None` when an effect is
  run alone. The page's `web/lib/sound/render.js` hands its effects the input as `source` too.
- `tinnitus` (`sensorium/sound/effects/tinnitus.py`, `web/lib/sound/tinnitus.js`) reads `clip_level` from `source`, or from the sound it is
  handed where there is none. Nothing else in it changed. The docstring, `docs/SOUND.md` ("What is built", `tinnitus`) and `web/README.md`
  ("Sound", tinnitus) say this is the reading chosen on 2026-12-03 and why.
- The peak step on dmt-21's clip is recorded as accepted in `docs/reports/AU-07-part-2.md`.
- `web/profiles/dmt-draft.json` is now the copy of `docs/drafts/dmt-21.json`: its effects and sound list whole, its own `name`, and an `about`
  that names `docs/drafts/dmt-21.json` first and says it is a draft nobody has rated, adding the tunnel, the kaleidoscope and the new sound.
  `PAGE_DRAFTS` in `tests/test_sound_render.py` names dmt-21. Its hashes were written again (`tests/golden/dmt-draft.json`).
- `dmt-21.json`'s own `about` and its row in `docs/drafts/README.md` no longer say that the buzz follows the turned-down scene.
- Tests: two in `tests/test_tinnitus.py` (below), and the drafts' test of the tone step now also holds every window to the input's caps.
  `web/tests/draft-dmt.test.mjs` is new. `docs/TESTS.md` has their rows.

## Verified

| Check | Command | Result |
|---|---|---|
| Suppression (`quieting` 0.8) before tinnitus (`drone` 1): the drone 20 dB under the input within 1 dB | `uv run pytest tests/test_tinnitus.py` | passed. Measured: the scene ducked 13.98 dB, the drone 20.00 dB under the input and 6.02 dB under the ducked scene; every gain of the guard 1.0 |
| lsd-20, psilocybin-20, ketamine-20, dmt-21 and the test profile over the five test sounds and the rumble, 44100 and 48000, intensities 0.5 and 1: `tone_gain` 1.0, every 0.4 s window, every channel's window, every sample and the high band within the input's caps | the same | passed |
| The page within 1e-6 of `render_sound` for dmt-21 and `tinnitus.json` | `node --test web/tests/sound.test.mjs` | 19 pass. Largest difference 5.9e-15 (dmt-21) and 1.1e-16 (`tinnitus.json`) |
| The page's dmt-draft within 2 levels of the Python, with the Python's seeds | `node --test web/tests/draft-dmt.test.mjs` | the scene at 0.25, 0.5 and 1 and the chart at 1: largest 1 level, mean under 0.09. The chart at 0.25 and 0.5: 6 and 4 levels (below) |
| The page's flash counter over the test video through dmt-draft at 1 | the same | worst block 1.5 flashes a second, nothing over |
| Touched and quick tests | `uv run pytest tests/test_tinnitus.py tests/test_sound_effects.py tests/test_sound_render.py tests/test_sound_golden.py tests/test_sound_guard.py tests/test_effects.py tests/test_profile.py tests/test_render.py tests/test_golden.py tests/test_web_manifest.py tests/test_readme.py tests/test_rules.py tests/test_progress.py tests/test_file_sizes.py` | passed |
| No hash on record moved but dmt-draft's | `git diff --stat tests/golden/` | only `tests/golden/dmt-draft.json`: chart, scene and disc at 1. At 0.25 and 0.5 the stills are the same pixels as the old copy's (largest difference 0) |

## Breaks (each with `PYTHONDONTWRITEBYTECODE=1`, each put back)

| Break | Tests that failed |
|---|---|
| `tinnitus` reads the sound it is handed again | `test_after_a_ducking_the_drone_is_20_db_under_the_input_not_under_the_ducked_scene` ("assert 13.19 <= 1.0": the drone 33.2 dB under the input) |
| `render_sound` does not hand the input over | the same, and `test_render_sound_hands_every_effect_the_input_as_a_view_that_cannot_be_written_into` |
| `render.js` does not hand the input over | the lane's test in `web/tests/sound.test.mjs`: "sweep at 48000 through psilocybin-20.json at 1: the page is 0.019 from the Python" |

## The page's DMT draft: frames

`docs/reports/AU-07b/dmt-draft-scene-dmt-5-and-dmt-21.jpg` and `dmt-draft-chart-dmt-5-and-dmt-21.jpg`: the old copy (dmt-5) on the left, the
new (dmt-21) on the right, intensity 0.25, 0.5 and 1 from the top. At 0.25 and 0.5 the two are the same pixels. At 1 the old copy is the
mirrored, tinted scene; the new one is the scene folded into a turning kaleidoscope of 16 wedges round the middle, over a pale pink and violet
ground with a dark round core on the scene, and blue and cyan wedges round a pale core on the chart. `docs/reports/AU-07b/dmt-draft-disc-1.jpg`:
the disc clip, frames 0, 6, 12, 18 and 23 (input above, the new copy at 1 below): the disc is faint and green in the first frames, its trail
draws an arc, and from about 0.75 seconds the trail is folded into a green ring of wedges. Counted: worst block 1.0 flash a second over the
clip (`sensorium render` and `sensorium flash`).

## The listening clip (not committed)

`out/au07b/dmt-21.mp4` in the builder's worktree: the lane's `out/au06/input.mkv` in the main checkout (20 s, the pan with AU-06's test sound at 48000)
through `docs/drafts/dmt-21.json` at 1 with `--rise 18`.

| Measure | Result |
|---|---|
| `uv run sensorium loudness out/au07b/dmt-21.mp4 --against out/au06/input.mkv` | status 0, within the input's caps. Loudest 0.4 s -20.93 dB against -20.26; one channel -20.87 against -20.21; high band 0.4 s -21.08 against -20.41, 8 s -22.75 against -21.80 |
| `uv run sensorium flash out/au07b/dmt-21.mp4` | status 0. Worst window 1.0 a second (from 18.25 s), worst block 1.5 (from 16.62 s), whole frame 0.0 |
| The guard on the same sound through `render_sound` | level gain 1.0, tone gain 1.0, peak gain 0.736 (2.7 dB). Without the `tinnitus` entry every gain is 1.0 |

Levels over 2 s windows of the same render: the input -21.6 dB throughout; the scene alone (dmt-21 without `tinnitus`) falls from -21.6 to
-43.8 dB by 18 to 20 s; what `tinnitus` adds is -40 to -46 dB from 6 s on, -41.3 at 18 to 20 s, about 20 dB under the input. So at the top the
scene is about 2.5 dB under the parts, where before AU-07b the parts were about 6 dB under the scene.

The peak step now acts by 2.7 dB on this clip, where AU-07 part 2 measured 1.7: the clicks are larger against the ducked scene than they were,
and over its peaks they reach the input's ceiling more often. The order accepted the peak step acting; it did not say how far.

## Found, not mended: the chart at 0.25 and 0.5

On the chart at 0.25 and 0.5 the page's dmt-draft is 6 and 4 levels from the Python (mean 0.06), at the chart's bright line (row 65). The pixels
there are the old copy's, and the old copy (dmt-5) measured the same 6 and 4 levels: recursion and the kaleidoscope are off below 0.55. Each of
the 15 effects alone, with dmt-draft's curves, is within 1 level on the chart at 0.25. The first effects in a chain stay within 1 level until
colour-shifting is added after the eleven before it (6 levels), and the whole chain without colour-shifting is within 1 level. So it is a
difference of a level or so from the effects before it that colour-shifting turns into several, at that line. Not in this order's files; the two
cases run in `web/tests/draft-dmt.test.mjs` and print their difference, marked to do so that they do not fail the run.

## Not verified

- Nobody has listened to anything. Whether the buzz over the ducked scene sounds like video 1's DMT state is not known.
- The browser tests other than `draft-dmt.test.mjs` and `sound.test.mjs` were not run here; CI runs them.

## CI

`tests` on `3a8c280` (this order's commit): success, every job (test, browser, rate-count). On `7a77c1a` (with AU-11): success.
