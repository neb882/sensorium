# FX-13: stepped copies

> **Status 2026-12-02:** sent to a builder.

**Branch:** `fx-13-stepped-copies`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the ketamine profile can show what its reference shows. The profile has a steady doubled picture. The
reference has none: it has short bursts in which part of the picture is followed by three to five see-through
copies of itself, stepped one behind another along a line, 30 to 50 percent solid, reaching 0.04 to 0.16 of
the frame's height. Each burst swells out and clears back to one sharp picture in 1 to 3.5 seconds
(`docs/REFERENCES.md`, "What a second model saw and heard in video 1": described by a second model, sizes by
eye, times counted). One burst runs up and down in the middle of the frame and two run slantwise over the
outer parts. The copies do not follow anything that moves, so they are not trails.

This order builds the copies. The bursts need no code: a profile's waves, cut off at the bottom of a
parameter's range, already make a strength come and go (`docs/PROFILES.md`). No profile changes here.

## Files

May touch: a new `sensorium/effects/stepped_copies.py`, a new `tests/test_stepped_copies.py`, a new
`tests/profiles/copies.json` with its `tests/golden/copies.json`, `web/effects.json` (only by running the
command that writes it), `docs/EFFECTS.md` (the table of what is built and the effect's own section),
`CLAUDE.md` (only the counts of built effects and one row of the tests' table), `docs/reports/FX-13.md` and
`docs/reports/FX-13/`.

May not touch: any other effect (`double_vision.py` stays as it is), `sensorium/warp.py`,
`sensorium/render.py`, anything else under `web/`, any existing file in `tests/`, `tests/golden/` or
`tests/profiles/`, `web/profiles/`, `docs/PROGRESS.json`. No existing hash may move.

## Do

The effect is named `stepped-copies`. The Effect Index has no entry for copies of a still thing laid out in
steps: its `double-vision` is two views as from crossed eyes, and its `tracers` and `after-images` follow
movement and time. So the effect takes a plain name, `index_entry = False`, and its `built_to` says what is
written under "Decides", with its standing.

| Parameter | Range | Default | Kind | What it does |
|---|---|---|---|---|
| `reach` | 0 to 0.2 | 0 | strength | How far the last copy lies from the picture, as a part of the height. |
| `copies` | 1 to 6 | 4 | character | How many copies follow the picture. Read as the nearest whole number. |
| `angle` | -180 to 180 | 0 | character | The way the copies step off, in degrees. 0 is to the right and 90 is straight down, as in `double-vision`. |
| `solidity` | 0 to 0.8 | 0.4 | character | The share of the light the copies carry together. The picture itself keeps the rest. |
| `fade` | 0 to 1 | 0.5 | character | How much fainter each copy is than the one before it. At 0 all copies are equal. At 1 only the first is seen. |
| `place` | -1 to 1 | 0 | character | Where in the frame the copies show. 0 is everywhere, 1 is the middle only, -1 is the outer part only. |

The arithmetic, in linear light, with `n` the whole number of copies and `h` the frame's height:

- Copy `k` (1 to `n`) is the picture read at a point shifted back by `k / n * reach * h` along the angle,
  with `sensorium.warp.sample` and `edge="mirror"`, as `double_vision.py` reads its copies.
- Copy `k` has weight `(1 - fade) ** (k - 1)`, and the weights are scaled to add up to `solidity`. With
  `fade` 1 the first copy has all of it.
- The mix at a pixel is `(1 - s) * picture + sum of weight[k] * copy[k]`, where `s` is `solidity` times the
  place weight at that pixel.
- The place weight uses the pixel's distance from the frame's centre as `dark_edge.py` measures it (`rho`:
  0 at the centre, 1 at the middle of the nearer pair of edges, read that file for the exact form). For
  `place` 0 it is 1 everywhere. For `place` above 0 it is 1 at the centre and falls smoothly to `1 - place`
  at `rho` 1 and beyond. For `place` below 0 it is 1 at `rho` 1 and beyond and falls smoothly to
  `1 + place` at the centre. Use the smooth step `t * t * (3 - 2 * t)`. Write the form you use into the
  effect's text and test it at the centre, at an edge's middle and at a corner.
- A pixel whose place weight is 0 keeps the input's own numbers exactly.
- With `reach` 0 the frame is returned unchanged, the same object.

`tests/profiles/copies.json`, class `test`: `reach` from 0 at intensity 0 to 0.1 at 1, `angle` flat at 30.

## Measure

- Seconds for one 1920 by 1080 frame at `reach` 0.1 with 4 copies.
- Flashes: the still `scene` at 640 by 360 and 24 frames a second for 6 seconds, through a profile written
  for the measurement that puts one wave of period 2 on `reach` (curve flat at 0, depth 0.2, so that the
  copies come and go once every 2 seconds at full reach), counted with `tools/flash_count.py`. Give the
  whole-frame count and the most any block makes in a second.

## Done when

`uv run pytest` passes, with these new tests, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set:

- **Where the copies lie.** One white pixel on black, 4 copies, `fade` 0, `place` 0: four fainter dots lie
  at one, two, three and four quarters of `reach * h` from it along the angle, for angles 0, 90 and 30, and
  nowhere else.
- **How bright they are.** The picture's dot keeps `1 - solidity` of its light and the copies share
  `solidity`, equally at `fade` 0 and each `1 - fade` times the one before otherwise, in linear light. At
  `fade` 1 there is one copy.
- **Light is kept.** On a frame with no mirrored reads in play (a dot far from the edges), the sum of linear
  light over the frame is the input's, to 1 part in a million.
- **The count is a whole number.** `copies` 3.4 gives what 3 gives, and 3.6 what 4 gives.
- **Place.** With `place` 1 a dot at the centre gets copies at full strength and a dot at an edge's middle
  gets none, and its pixels keep their values exactly. With `place` -1 the reverse.
- **A flat frame stays flat,** to within one part in a million, at any setting.
- **Two sizes agree:** a disc at 320 by 180 and 640 by 360: its copies' edges are at the same places as parts
  of the height, to within one pixel of the smaller frame.
- **Mirrored edge:** a bright line at each edge is not smeared into a band, as `tests/test_double_vision.py`
  checks.
- **It comes and goes with a wave, without flashing:** the measurement above stays under 1 flash a second in
  every block, and in that clip the frames at the wave's low half are the input exactly.
- The tests in `tests/test_effects.py` find the effect and pass, `tests/test_web_manifest.py` passes with
  `web/effects.json` written again, and `npm test` still passes.

For the orchestrator's look, save under `docs/reports/FX-13/`: the `scene` and the `chart` at intensity 0,
0.5 and 1 through the test profile; the `scene` at `reach` 0.1 with `place` 1, 0 and -1; and with `copies`
2, 4 and 6 at `fade` 0 and 0.5.

## Report

`docs/reports/FX-13.md`, on the order's branch. A table of each check with its command and last lines, each
break and the test it failed, the measurements, the CI run's result and head commit for both jobs, and the
pictures by path with what each shows. Do not say whether the result is plausible. Verified and not verified
are kept apart.
