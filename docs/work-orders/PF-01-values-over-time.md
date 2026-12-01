# PF-01: values that change over time

> **Status 2026-12-01:** done and merged. Report: `docs/reports/PF-01.md`. A second agent read the order before it was sent, and its eight findings were worked in.

**Branch:** `pf-01-values-over-time`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether a profile can move. Today one intensity and one set of values hold for a whole render
(`docs/PROFILES.md`, "What the format does not do yet"). The reference does not hold still: in every state of
the first reference video the luminance rises and falls about once every two to five seconds, and each state
builds from the unaltered shot over 30 to 40 seconds (`docs/REFERENCES.md`, measured). A description of the
ketamine test panels said the same of the reference and found the profile static beside it
(`docs/references/`). This order adds two things, in the Python renderer only:

1. **Waves.** A profile may put slow waves on a parameter, so that its value swings about its curve.
2. **A rise.** A render may climb from intensity 0 to its intensity over a number of seconds.

The page's copy of the profile loader is a later order. No profile in `web/profiles/` changes here.

## Files

May touch: `sensorium/profile.py`, `sensorium/render.py`, `sensorium/cli.py`,
`sensorium/effects/__init__.py` (only the `Param` type and what lists it),
`sensorium/effects/brightness_alteration.py` and `sensorium/effects/visual_noise.py` (only to mark one
parameter each, step 3), `web/effects.json` (only by running the command that writes it), `docs/PROFILES.md`,
`docs/EFFECTS.md` (only "How to add an effect", for step 3), `CLAUDE.md` (the commands and the table of what
the tests prove), `tests/test_profile.py`, `tests/test_render.py`, `tests/test_cli.py`, `tests/conftest.py`,
`tests/test_web_manifest.py` (only its list of a parameter's keys, which gains `"steady"` after
`"strength"`), a new `tests/profiles/waves.json` with its `tests/golden/waves.json`, `docs/reports/PF-01.md` and
`docs/reports/PF-01/`.

May not touch: any other effect, `sensorium/io.py`, anything else under `web/`, `web/profiles/`, `docs/PROGRESS.json`, any existing
file in `tests/golden/` or `tests/profiles/`. No existing hash may move: if one does, stop and report.

## Do

### 1. Waves in a profile

A parameter's entry in `params` is either a curve, as now, or an object:

```json
"stops": {
  "curve": [[0, 0]],
  "waves": [
    {"period": 4.0, "depth": [[0, 0], [1, 0.5]], "phase": 0.25}
  ]
}
```

| Key | What it holds |
|---|---|
| `curve` | The curve, as now. Needed. |
| `waves` | One to four waves. May be left out: an object with only `curve` means what the bare curve means. |
| `period` | Seconds for one full swing, from 2 to 600. |
| `depth` | A curve over intensity, in the parameter's own units: how far the value swings to each side. Every value is from 0 to the width of the parameter's range (`high - low`). For a strength parameter its first value is 0. |
| `phase` | Where in its swing the wave is at 0 seconds, as a part of one swing from 0 up to but not including 1. May be left out: 0. |

The value of a parameter at intensity `i` and `t` seconds is

    clip(curve(i) + sum over the waves of depth(i) * sin(2 * pi * (t / period + phase)), low, high)

- The clip is to the parameter's own range. A wave whose low half is cut off at the range's edge is allowed:
  it is how an effect is made to come and go.
- A still picture is at 0 seconds, as it is for the effects now.
- `EffectUse.values(intensity)` becomes `EffectUse.values(intensity, seconds=0.0, hold=None)`. `hold` is the
  intensity at which a steady parameter (step 3) is read, and `None` means `intensity`. The render loop asks
  for the values of each frame at that frame's time, with `hold` at the render's own intensity.
- With no waves the values must be the same numbers as now, bit for bit, so that no hash moves.
- The loader refuses, each with a message that names the place: a wave on a parameter marked `steady`
  (step 3 says which); a period outside 2 to 600, or not a number; a depth that is not a curve, or has a
  value outside 0 to the range's width; a strength parameter's depth whose first value is not 0; a phase
  outside 0 up to 1, or not a number; no waves in the list, or more than four; an unknown key in the object
  or in a wave; a missing `curve`, `period` or `depth`. As now, it lists every problem in one message.
- `true` and `false` are not numbers here, as they are not in a curve (`_number`).
- A depth is a list of `[intensity, value]` points with the same rules for its intensities as any curve. Its
  values have their own rules, the two above, and not the parameter's range or the rule that a strength
  parameter's curve starts at its default.
- The shortest period is a named constant with its reason beside it: at 2 seconds one wave makes at most one
  rise and one fall in 2 seconds, which is half a flash a second against the limit of three. That is a margin
  for one wave on its own. It proves nothing about several waves through an effect together, so the count on
  a finished render stays the check (`CLAUDE.md`, hard rules). Say this in `docs/PROFILES.md` too.
- The format stays `1`: every file that loaded still loads and means the same.

### 2. A rise

- `render(frames, profile, intensity, *, rise=0.0, ...)`. With `rise` above 0 and a frame rate, the frame at
  `t` seconds is rendered at intensity `intensity * s(t / rise)`, where `s(x) = x * x * (3 - 2 * x)` for `x`
  from 0 to 1, and 1 above. With `rise` 0 nothing changes.
- `rise` below 0 is refused, and so is a `rise` above 0 for a still picture (no frame rate), each with a
  message. Both are a `ValueError` raised when `render` is called, before any frame is asked for, as the
  check of the frame rate is now.
- The command line: `sensorium render ... --rise SECONDS`, refused for a picture with the library's message
  and status 2, as other bad input is.

### 3. Steady parameters: one value for a whole render

Two parameters set how fast time runs inside their effect: `period` of `brightness-alteration` and `rate` of
`visual-noise`. Each effect multiplies the frame's time by them. If such a number changed during a render,
the effect would jump, and late in a clip a slow change would become a fast one, which could flash.

- `Param` gains `steady: bool = False`. Mark those two parameters `steady=True`. No other parameter is marked.
- A steady parameter takes no wave (step 1). In a render with a rise its value is read from its curve at the
  render's intensity, not at the frame's (`hold`, step 1).
- `sensorium effects` prints "steady" beside such a parameter. `sensorium effects --json` gives `"steady"`
  for every parameter, after `"strength"`, and `web/effects.json` is written again by that command.
- `docs/EFFECTS.md`, "How to add an effect", gains the rule: a parameter that the effect multiplies by time
  is marked steady.
- The word is not "fixed" because the page already uses that word, as a class on a slider's row, for a value
  the visitor has set by hand. The two are not the same thing and must not be wired together.

### 4. The test profile

`tests/profiles/waves.json`, class `test`: `brightness-alteration` with `stops` on a flat curve at 0 and one
wave (period 2, depth from 0 at intensity 0 to 1 at intensity 1, phase 0.25), and `colour-suppression` with
`greyness` on a curve from 0 to 0.4 and one wave (period 3, depth from 0 to 0.4, phase 0.1). Its hashes go in
`tests/golden/waves.json`, written the way `tests/test_golden.py` says. That test renders two still pictures,
which are at 0 seconds, and one clip that ends before 1 second. So the hashes hold the waves at their start
only, and the tests under "Done when" carry the rest.

### 5. Documents

`docs/PROFILES.md`: the object form, the table above, the formula in words, the shortest period and what it
does and does not guarantee, the rise, steady parameters. Take "A profile cannot change over the length of a
clip" out of "What the format does not do yet" and say there what is still missing: the page does not read
waves yet. `CLAUDE.md`: the `--rise` command and the tests' table.

## Measure

- Seconds for `uv run pytest` before and after.
- For the test profile on the `scene` at intensity 1, 12 frames a second for 6 seconds: the mean luminance of
  each frame as a list, and the flashes a second over the whole frame and in the worst block, counted with
  `tools/flash_count.py`.

## Done when

`uv run pytest` passes, with these new tests, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set. The loader, the arithmetic and the clip go in `tests/test_profile.py`. The
command line goes in `tests/test_cli.py`. The rest go in `tests/test_render.py`. A stand-in effect that
writes down the values it is handed on each frame goes in `tests/conftest.py`, beside the two there.

- **The loader** refuses each thing in step 1's list, one test case each, and accepts an object with only
  `curve`.
- **The arithmetic.** `values(i, t)` equals the formula, worked out in the test, at intensities 0, 0.3 and 1
  and at 0, 0.5, 1.7 and 100 seconds, for one wave and for three.
- **The clip.** A wave that would pass the range's edge gives the edge's value, and never a value outside
  the range, over a full swing.
- **Intensity 0 is the input** for every frame of a 3 second clip through `waves.json`.
- **The values reach the effects.** Through a profile written in the test, with waves on the stand-in
  effect's parameters, at 4 frames a second: the values the effect is handed on each frame are the formula's,
  worked out in the test, at that frame's time. Include a frame past 100 seconds.
- **The picture moves.** `synth.scene()` repeated for 7 seconds at 4 frames a second (frames 0 to 27)
  through `waves.json` at intensity 1: every frame differs from the one before it, and frames 24 to 27
  differ from frames 0 to 3 by at most 1 level each (6 seconds is a whole number of both periods).
- **No hash moves:** `tests/test_golden.py` passes for every existing profile without writing any hash again.
- **The rise.** Through `tests/profiles/example.json` at intensity 1 with `rise` 2 at 4 frames a second:
  frame 0 is the input; every frame from 2 seconds on is the same as that frame of the render with no rise;
  frame 4 (1 second) is the same as frame 4 of a render at intensity 0.5 with no rise. A still picture with a rise, and a rise below 0, are
  refused.
- **A steady parameter under a rise.** The stand-in effect has one steady parameter and one that is not,
  each on a curve that is not flat. On every frame of a rise it is handed the steady one at the render's
  intensity and the other at the frame's. And `period` of `brightness-alteration` and `rate` of
  `visual-noise` are marked steady, and no other parameter of any effect is.
- **The command line:** `--rise` on a folder of frames gives the library's frames, and on a picture ends
  with status 2 and the message.
- **Flashing.** `brightness-alteration` on a flat frame of 0.5 grey at 24 frames a second, counted with a
  copy of `_flashes_a_second` from `tests/test_visual_noise.py` (copy it into `tests/test_render.py` and say
  where it came from; that file is not yours to change). Two profiles written in the test, both at
  intensity 1 with the shortest period and the deepest swing the format allows on `stops` (depth the full
  width of its range):
  - one wave, phase 0.25, for 6 seconds: under 1 flash a second. The orchestrator measured 0.5.
  - the same wave with the effect's own `swell` at 1 and `period` at 2, for 30 seconds: under 3 flashes a
    second. The orchestrator measured 1.0, twice the single wave, because the effect's own swell multiplies
    the wave. This is a measurement of one bad case and not a proof for all of them.
- `tests/test_web_manifest.py` passes with the rewritten `web/effects.json` and its key list changed, and
  `npm test` still passes (86 tests on `main` today).

For the orchestrator's look, save under `docs/reports/PF-01/` a strip of the `scene` through `waves.json` at
intensity 1: twelve frames half a second apart, labelled with their times.

## Report

`docs/reports/PF-01.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, the measurements, the CI run's result and head commit for both
jobs, and the strip by path with what it shows. Verified and not verified are kept apart.
