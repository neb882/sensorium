# FX-09: brightness alteration

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-09.md`.

**Branch:** `fx-09-brightness-alteration`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether a profile can make the picture brighter or dimmer, steadily or in slow swells. The first reference
video's ketamine state has a bright surge and its deliriant state has overexposed bursts, and in every one of
its states the brightness rises and falls about once every two to five seconds, measured from the file
(`docs/REFERENCES.md`). The ketamine profile has no effect for this yet (`docs/reports/PR-01.md`).

A change of brightness that comes and goes is a flash if it is fast. This effect is built so that it cannot
be: its swells have a shortest length, and a test counts flashes at the top of every range.

## Files

May touch: a new `sensorium/effects/brightness_alteration.py`, a new `tests/test_brightness_alteration.py`, a
new `tests/profiles/brightness.json`, a new `tests/golden/brightness.json`, `docs/reports/FX-09.md` and
`docs/reports/FX-09/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `brightness-alteration`, built to <https://effectindex.com/effects/brightness-alteration>. Read
the entry. In this project's words: the view looks dimmer and darker than it is, or now and then brighter.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `colour_suppression.py` is the model for working in
   linear light, and `tracers.py` shows an effect that uses time.
2. In linear light, every pixel is multiplied by `2 ** (stops * level)`, then held to 0 to 1.
3. `level` is how much of the change is on at this moment: `1 - swell + swell * wave`, where
   `wave = 0.5 - 0.5 * cos(2 * pi * info.seconds / period)`. With `swell` 0 the change is steady. With `swell`
   1 it rises from nothing to its whole size and falls back, once every `period` seconds. A still is at 0
   seconds, where `wave` is 0.
4. Parameters:
   - `stops`, strength, -3 to 2, default 0: the change at its fullest, in doublings of the light. 1 doubles
     it, -1 halves it.
   - `swell`, character, 0 to 1, default 0: the share of the change that comes and goes.
   - `period`, character, 2 to 30, default 4: the seconds one swell takes.
5. With `stops` at 0 the frame comes back unchanged, as the input itself.
6. `flicker` stays False. Say in the module's first lines why it may: the shortest `period` is 2 seconds, so a
   pixel can rise and fall at most once in 2 seconds, which is half a flash a second against a limit of
   three.
7. A change of contrast, a tint, and bursts that come at uneven times are not built: say so there too.
8. Add `tests/profiles/brightness.json`, class `test`, with `stops` from 0 at intensity 0 to -1.5 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `stops` 1.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_brightness_alteration.py`, each checked by breaking
  the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - With `swell` 0, every pixel in linear light is the input's times `2 ** stops`, to within 1e-9, wherever
    that stays under 1, for `stops` -3, -1, 0.5 and 2, on the `chart`.
  - A pixel that would go over 1 comes out at exactly 1 in that channel, and no output is outside 0 to 1.
  - The ratio between a pixel's channels in linear light is unchanged wherever no channel reached 1.
  - With `swell` 1 and `period` 4 at 24 frames a second: frame 0 equals the input, the frame at 2 seconds has
    the whole change, the frame at 4 seconds equals the input again to within 1e-9, and the frame at 1 second
    has half of it (`level` 0.5).
  - With `swell` 0.5 the frame at 0 seconds has half the change and the frame at half a period has all of it.
  - The same clip at 12 and at 48 frames a second gives the same picture at the same second.
  - **It cannot flash.** On flat grey frames of 0.2, 0.5 and 0.8, at 24 frames a second for 6 seconds, with
    `swell` 1, `period` at its lowest, and `stops` at its highest and then at its lowest: count swings of the
    frame's mean relative luminance of 0.1 or more whose darker end is under 0.8. Two swings make a flash. No
    one-second stretch holds more than 1 flash. Write the count in the test, as
    `tests/test_visual_noise.py` does for its own flash test.
- `tests/golden/brightness.json`, written with
  `SENSORIUM_UPDATE_GOLDEN=brightness uv run pytest tests/test_golden.py`. `git status` shows no other file
  under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-09/`: `chart` and `scene` as input and at `stops` -2, -1, 1
  and 2 with `swell` 0, each as its own PNG and as one side-by-side per picture. And one strip of the `scene`
  with `stops` 1.5, `swell` 1 and `period` 4, at 0, 0.5, 1, 1.5, 2, 3 and 4 seconds, each frame labelled with
  its second.

## Report

`docs/reports/FX-09.md`, on the order's branch. A table of each check with its command and last lines of
output, the measurement, the flash counts, the CI run's result and head commit, and the frames by path with
what each shows. Verified and not verified are kept apart. Do not say whether the result is plausible.
