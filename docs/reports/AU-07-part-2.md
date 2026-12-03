# AU-07 part 2: `tinnitus`, report

Order `docs/work-orders/AU-07-part-2-tinnitus.md`, branch `au-07-tinnitus` from `lane-sound-dmt` (at `eed7c15`, with the lane's fix of the
order's title merged at `6dcf1c3`). One round. **Nobody has listened to anything this order makes.** What follows is measured, never heard.

## What was built

- `sensorium/sound/effects/tinnitus.py`: `tinnitus`, three parts added to the clip's own sound, each with its own strength: a drone (a soft low
  bed at `edge` 0, a buzz of every harmonic up to 4 kHz at `edge` 1, a second copy `beat` Hz higher so the two beat), a whine (a sine at `pitch`
  that swings `wobble` cents either way `trill` times a second) and a crackle (clicks of 2 to 6 ms of high-passed noise at `rate` a second, at
  times drawn as for a Poisson process, of a random size and side). The module's text writes out every recurrence. One seed from the renderer's
  stream; every other number from the lattice hash. No SciPy, no Fourier transform.
- `SoundContext.caps` (`sensorium/sound/__init__.py`), filled by `render_sound` (`sensorium/sound/render.py`) with the guard's caps worked out from
  the input; `None` when an effect is run alone.
- `tests/test_tinnitus.py`, `tests/profiles/tinnitus.json` with its picture hashes (`tests/golden/tinnitus.json`, the inputs unchanged, the same
  as `comb.json`'s) and sound hashes (`tests/golden/sound/tinnitus.json`, new). `tests/test_sound_render.py` and `tests/test_readme.py` take the new
  effect and count.
- Drafts `lsd-20`, `psilocybin-20`, `ketamine-20` and `dmt-21` (rows in `docs/drafts/README.md`).
- `docs/SOUND.md` ("What is built", `tinnitus`), `docs/TESTS.md`, `README.md`, and the counts in `sensorium/sound/__init__.py` and
  `sensorium/sound/effects/__init__.py`. `CLAUDE.md` still says three sound effects are built: not changed here (below).

## The main session's conditions, as built

| Condition | How it is held | Check |
|---|---|---|
| 20 dB under the clip's level over the 3 s before at a strength's top; 20 dB under `QUIET_LEVEL` over a quieter clip | Each part is made with a mean square of 1 and multiplied by `0.1 * strength * max(clip_level, QUIET_LEVEL)` | Tested within 1 dB, four parts, noise and silence, two rates; measured 19.73 to 20.13 dB |
| Fade over at least a second | Each strength slew-limited by the order's formula, from 0 | Tested: half the top half a second after a jump, at the top only after a second, and the same falling |
| High parts held to half of `held_cap` before mixing | `g = min(1, held_cap / 2 / (L * sqrt(whine**2 + (F * crackle)**2)))`, `F` below | Tested over a loud 80 Hz rumble |
| `tone_gain` 1.0 on every draft and the test profile | The hold | Tested: four drafts and the test profile, the five test sounds and the rumble, 44100 and 48000, intensities 0.5 and 1 |

## Checks

| Check | Command | Result |
|---|---|---|
| Unchanged at defaults, repeatable, finite, writes into nothing | `uv run pytest tests/test_sound_effects.py` | passed |
| Level, fade, whine pitch and wobble, two rates, `CHUNK`, tone step | `uv run pytest tests/test_tinnitus.py` | 39 passed |
| Touched and quick tests | `uv run pytest tests/test_tinnitus.py tests/test_sound_effects.py tests/test_sound_render.py tests/test_sound_golden.py tests/test_sound_guard.py tests/test_auditory_hallucination.py tests/test_effects.py tests/test_profile.py tests/test_render.py tests/test_golden.py tests/test_web_manifest.py tests/test_readme.py tests/test_rules.py tests/test_progress.py` | passed |
| No hash on record moved | the golden tests above | passed; only `tests/golden/tinnitus.json` and `tests/golden/sound/tinnitus.json` are new |
| The whole suite, locally | `uv run pytest` | passed (exit 0), after the fix below |

CI on the branch:

| Head | Conclusion | What failed |
|---|---|---|
| `9c10073` | failure | `tests/test_progress.py` (the order's title, fixed by the lane at `6dcf1c3`, merged here), and three tests that list the built sound effects (`tests/test_auditory_suppression.py`, `tests/test_sound_files.py`, two): caused by this change, which added `tinnitus` to the list |
| `aec8bb3` | failure | the same three listing tests |
| `deab1ab` | success | the listings take `tinnitus` |

## Breaks (each with `PYTHONDONTWRITEBYTECODE=1`, each put back)

| Break | Tests that failed |
|---|---|
| `UNDER` 0.1 to 0.316 (10 dB) | the 8 level-over-noise cases, the 8 level-over-silence cases, the follow test, the tone step on the test profile (18) |
| `SLEW` 1 to 1e9 (no slew limit) | the jump test for the drone and for the whine, the rise from the first sample (3) |
| `HIGH_HOLD` 0.5 to 100 (no hold) | the held-cap test, the tone step on the test profile and on dmt-21 (3) |
| the seed from an unseeded generator | repeatable, one number from the stream, clicks at the same times, `CHUNK`, `tests/test_sound_effects.py` repeatable, the sound hashes (6) |
| the early return at the defaults taken out | `tests/test_sound_effects.py`, the same object at the defaults (1) |

## The listening clips (not committed, under `out/au07/` of the builder's worktree)

| File | What | `sensorium loudness` | `sensorium flash` |
|---|---|---|---|
| `tinnitus.mp4` | `out/au06/input.mkv` (20 s, the pan with AU-06's test sound at 48000) through `dmt-21` with `--rise 18` to intensity 1 | status 0, within the input's caps; loudest 0.4 s window -20.93 dB against the input's -20.26; high band's loudest 8 s -22.75 dB against a held cap of -21.80 | status 0; worst window 1.0 a second, worst block 1.5 |
| `beds.mp4` | the first 6 s of the same input through `lsd-20`, `psilocybin-20` and `ketamine-20` at 0.8, joined (AAC written 0.25 dB down, as `sensorium.io` writes it) | status 0 against the three inputs joined (`beds-input.mkv`); each part's `.mkv` status 0 against the 6 s input | status 0; worst window 0.5 a second, worst block 1.5 at the joint |

What the guard did, measured through `render_sound` on the same sound: on `tinnitus.mp4`'s sound, level gain 1.0, tone gain 1.0, peak gain 0.818
(1.7 dB). `dmt-21` without its `tinnitus` entry gives a peak gain of 1.0, so the clicks' peaks, over a scene whose peaks are near its own ceiling,
made the peak step act. The beds: every gain 1.0.

Levels over 2 s windows of the same render: the parts together come in from 4 s, are 18 dB under the scene at 8 to 10 s (whine and crackle), and at
the top (16 to 20 s) the scene alone is 21 to 22 dB under the input, below the guard's quiet level, so the parts follow the quiet level and sit
about 6 dB under the scene.

**The peak step on dmt-21's clip, accepted (the main session, 2026-12-03, recorded by AU-07b).** On `tinnitus.mp4`'s sound the guard's
peak step acted, with a peak gain of 0.818 (up to 1.7 dB down), where clicks of the crackle fell on the scene's own peaks, over a scene whose
peaks are near its own ceiling. This is the guard doing its job: the clicks would have taken those samples over the input's ceiling, and the peak
step held them to it. No cap was changed for it. After AU-07b the parts follow the input's level, not the ducked scene's; AU-07b's report gives
the guard's gains on the same clip again.

## Choices the order left open

- The whine is a pure sine, with no band of noise.
- `wobble` is the swing either way of `pitch` (a swing of 30 cents goes from 30 under to 30 over).
- The level of a part is its mean over a long stretch. The drone's beat swings its 0.4 s level up to 3 dB over its mean; the crackle's short-term
  level depends on how many clicks fall in it.
- For the hold the crackle is counted as the level of 0.4 s holding one click of the largest size, where that is over its mean
  (`F = sqrt(max(1, 1 / (0.4 * rate * Z2)))`): at a click or two a second one click fills a window.
- The drone's second copy's harmonics are cosines, so at `beat` 0 the two copies do not cancel or double.
- The soft bed's overtones are 0.3 and 0.1 of the fundamental; the clicks are high-passed at 2000 Hz; their sizes span 18 dB. All guessed.
- In `dmt-21`, `auditory-suppression` (`quieting` 0 to 0.8 from intensity 0.55, 14 dB) is placed after `auditory-distortion` and before
  `tinnitus`, so that the parts are not muffled or turned down by it.
- The phases start at 0 at the first sample, so the tones are the same in seconds at every rate.
- `beds.mp4` is three 6-second renders joined; each was rendered from the same 6-second cut of the input.

## What the order got wrong, or did not decide

- **The ducking cannot put the scene under the buzz.** The order asks dmt-21 to raise `quieting` "so the scene is ducked under the buzz". Under the
  binding condition each part is 20 dB under the clip's level as the effect is given it, so the buzz follows the turned-down scene, and stays 20 dB
  under it (or 20 dB under the quiet level once the scene is below that). Built as asked; the main session decides whether the parts should follow
  the input's level before the profile's effects instead. It decided so on 2026-12-03, and AU-07b built it (`docs/reports/AU-07b.md`).
- **`CLAUDE.md`'s count** of built sound effects (three) is not corrected: the builder does not edit `CLAUDE.md` on an agent's word. Two places:
  the overview and the `sensorium effects --sound` line.
- The order speaks of "the four test sounds"; `sensorium/sound/synth.py` has five (silence among them). The tests use all five and the rumble.
- The order says the drafts are each "the newest draft with `tinnitus` added and nothing else changed"; dmt-20 has no `auditory-suppression` entry,
  so dmt-21 adds one.

## Not done or not verified

- Nobody has listened to anything. Whether any part sounds like a reference is not known.
- The page's version (after WB-28) is not built; the portability to JavaScript within 1e-6 is argued from the recurrences, not tested.
- The high parts' hold is not proven for a 0.4 s stretch with many more clicks than its mean, or for one channel when clicks fall on one side.
