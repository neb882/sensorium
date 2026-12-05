# FX-17: a blur stretched along an angle, and a blur of part of the frame

> **Status 2026-12-02:** written, read by `sn-reader` and mended.

**Branch:** `fx-17-stretched-blur`, from `main`.
**Worktree:** given in the brief. **For:** builder at high effort, because it changes how a picture is computed.
**Budget:** one sitting. No download.

## Decides

Whether the first thing reply 026 lists as out of reach of every built effect can be drawn:

1. **A smear straight up and down.** In the first reference video's deliriant state, each burst smears the
   picture up and down while thin sideways detail stays sharp. The ratio of vertical to horizontal sharpness
   falls from 1.13 to 0.47 (`docs/exchange/026-a-first-deliriant-draft.reply.md`, section 1, 03:01.50 to
   03:05.25, and section 4, item 1; measured by the second model from the file).
   - `visual-acuity-suppression` blurs evenly in every direction.
   - The draft `docs/drafts/deliriants-1.json` stands in eight stepped copies under a light blur. Its round 2
     shows the copies as beads, and its round 3 trades that against blur across.
   - Standing: seen in video 1 only.
2. **A blur of the outer part only.** In the same state's sink, the edges smear while the middle stays sharper,
   until about 03:19 (reply 026, section 1, 03:13.00 to 03:25.75; outer sharpness 0.032 against 0.063 in the
   middle at 03:17.50).
   - The Effect Index entry for visual acuity suppression
     (<https://effectindex.com/effects/visual-acuity-suppression>) says the blur may cover the whole view or
     only parts of it. The module's docstring says blurring parts is not built yet.
   - Standing: described (the entry), with the place in the frame seen in video 1.

Both become parameters of `visual-acuity-suppression`, not a new effect: it is still a loss of sharpness, and the
Effect Index entry covers part of the view.

The page's version is not part of this order. The page lane ports it after it merges. Until then the page shows
three sliders that do nothing, as it did for `rays` before WB-14. That is accepted.

## Files

May touch:

- `sensorium/effects/visual_acuity_suppression.py` and `tests/test_visual_acuity_suppression.py`;
- new `tests/profiles/smear.json`, with its file in `tests/golden/`;
- `web/effects.json`, written by `uv run sensorium effects --json --output web/effects.json` and by nothing else;
- `docs/EFFECTS.md`: the row of `visual-acuity-suppression` (in "What is built", with its "not built yet" cell),
  and a new section for it after "Contrast";
- `CLAUDE.md`, only the "What the tests prove" row for `tests/test_visual_acuity_suppression.py` (add one if
  there is none);
- new `docs/reports/FX-17.md`, and its pictures as JPEG files under 400 KB.

Nothing else. In particular, change no draft and no profile in `web/profiles/`.

## Do

### 1. Three parameters

Add them after `blur`, in this order. None is strength or steady.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `across` | 0 to 1 | 1 | The blur across `angle` as a part of the blur along it. At 1 the blur is round, as now. At 0 it is a line along `angle`. |
| `angle` | 0 to 180 | 90 | The direction of the blur's long axis, in degrees, with x running right and y running down (as `stepped-copies`' `angle`). 90 is up and down. 0 and 180 are the same direction. |
| `place` | -1 to 1 | 0 | Where in the frame the blur shows. 0 is everywhere, 1 is the middle only and -1 is the outer part only. |

- The standard deviation along `angle` is `blur` times the height, as now. Across it, it is `across` times that.
- `place` uses `place_weight` from `sensorium/effects/stepped_copies.py`, imported, not copied. Mix in linear
  light: `out = input + w * (blurred - input)`, with `w` the weight. At `place` 0 there is no mix, and the
  blurred picture is the output as now.
- Where the weight is 0, the pixel is the input's own numbers. Encoding back from linear light does not return
  every value exactly, so do as `stepped-copies` does: `np.where(w > 0, out, frame)`.
- Each parameter's text says what it does to the picture, in the manner of `blur`'s, and ends with a full stop.
- The `summary` changes to say that the blur can run along one direction and cover only part of the frame. The
  `title` stays "Blur".

### 2. The computation

- **At `blur` 0, return the very array handed in,** as now.
- **At `across` 1, any `angle`, and `place` 0, every pixel is what the effect gives now, bit for bit.** Keep the
  present path (`blur_axis` down, then across) for that case, chosen by `across == 1.0 and place == 0.0`
  exactly. `tests/profiles/acuity.json` and every profile that uses the effect then keep their hashes. Keep the
  name `gaussian_kernel`: `web/tests/kernel.py` imports it.
- **At `angle` exactly 0, 90 or 180, and `across` below 1,** use the same two `blur_axis` passes, each with its
  own standard deviation. At 90 the long axis is down (axis 0) and the short one across (axis 1). At 0 and 180 it
  is the other way round.
- **At any other angle,** make two line passes with a module-level function
  `blur_line(linear, weights, angle)` (`angle` in degrees, as the parameter is):
  1. Along `angle`: the sum over `k` from `-r` to `r` of `w[|k|]` times the picture moved by `k` pixels along
     (cos, sin) of the angle.
  2. Then the same across, `blur_line` at the angle plus 90 degrees, with the across standard deviation.
  - The weights `w` and the reach `r` come from `gaussian_kernel` of each pass's standard deviation.
  - A move by a part of a pixel is the mix of the four pixels around the point, by how close each is, as
    `sensorium/warp.py`'s `sample` does. The move is the same for every pixel, so it can be done with shifted
    slices of a padded picture and four weights, not a read at every point. Use `sample` itself only if it is as
    fast.
  - Pad by `r + 1` copies of the edge pixel on every side, so that the border pixels are repeated outward, as
    `blur_axis` does now. A pad of `r` is too small: cos 90 degrees is not exactly 0, so a move of `k` pixels
    straight down also moves sideways by a sliver, and its neighbour lies one pixel further out.
  - The line passes are about seven times slower than the axis passes (the reader's prototype: 2.0 seconds
    against 0.3 for a frame of 960 by 540 at `blur` 0.02). That is accepted. Say so in the docstring.
  - Add in a fixed order with no library routine for the sum, as `blur_axis` does, so that every machine gives
    the same pixels.
- **When `across` is 0, skip the pass across.** A standard deviation of 0 is no blur, and `gaussian_kernel`
  divides by it.
- Do the work in linear light, as now. Clip to 0 to 1 at the end, as now.
- `flicker` stays False.

### 3. The docstring

It says:

- what `across` and `angle` are built to: the first reference video's deliriant state, as the second model
  measured it (reply 026), seen in that video only;
- that `place` is built to the Effect Index entry's "only parts of it", with the frame's middle and outer part as
  the only places;
- what is still not built: a blur that changes direction across the frame (along rays, say), and a part of the
  frame other than the middle or the outer part;
- that nobody has rated it.

Remove the sentence that says blurring parts of the view is not built yet.

### 4. The test profile and its hashes

- `tests/profiles/smear.json`: `visual-acuity-suppression` with
  - `"blur": [[0, 0], [1, 0.02]]`,
  - `"across": [[0, 0.15], [1, 0.15]]`,
  - `"angle": [[0, 60], [1, 60]]`,
  - `"place": [[0, -0.8], [1, -0.8]]`,

  in the shape of `tests/profiles/rays.json`, its `name` the file's stem. The angle of 60 makes the line passes
  run.
- Write its hashes with `SENSORIUM_UPDATE_GOLDEN=smear` (`CLAUDE.md`, "Commands"), after looking at the frames.
  No other profile's hash may move. If one does, stop and report.

### 5. Documents

- `docs/EFFECTS.md`: the effect's row and section given the three parameters, with each one's standing.
- `web/effects.json`, written again by the command.

## Checks

In `tests/test_visual_acuity_suppression.py`, added to what is there. Change an existing test only where the new
parameters must be handed in, and say which in the report. The helper `blurred()` (line 14) hands the effect
`{"blur": blur}` alone: hand it the new parameters' defaults as well.

- **The old path stays.** At `across` 1 and `place` 0, the pixels equal those of the effect as it was, to the
  last bit. Keep a copy in the test of the old `apply` with its own copies of `blur_axis` and `gaussian_kernel`,
  so that a later change to the module cannot change both sides. Try `angle` 0, 37 and 90, `blur` 0.004 and
  0.02, on both test pictures (`sensorium.synth`).
- **The line passes agree with the axis passes.** `blur_line` at `angle` 0 and at 90, followed by its pass
  across, gives the axis passes' pixels to within 1e-9, at `across` 0.3 and 0, on the scene picture.
- **A dot becomes a line along the angle.**
  - Setup: one white pixel on black, in the middle of a frame of 201 by 201, `blur` 0.03, `across` 0, `place` 0.
  - At `angle` 90, the light is spread over the dot's column, and no other column holds more than 1e-6 of it.
  - At `angle` 45, the light's centre lies on the dot, and its spread along the diagonal (the second moment of
    the light, measured along (1, 1) over the square root of 2) is the along standard deviation within 5
    percent. Its spread across the diagonal is under 1 pixel.
  - At `angle` 135, the same along (-1, 1).
- **`across` sets the shape.** On the same dot at `angle` 30 and `across` 0.5, the ratio of the spread across
  to the spread along is 0.5 within 5 percent.
- **`angle` 0 and 180 give the same pixels,** to 1e-9: `blur_line` at 0 against `blur_line` at 180, at
  `across` 0.3, on the scene picture. (Through `apply` both take the axis passes, so that would prove nothing.)
- **Light is kept.** On the dot with `place` 0, the total light in linear light is the dot's within 1e-9, at
  `angle` 30, 90 and 150 and `across` 0 and 0.5, with the dot far enough from the edges that nothing reaches
  them.
- **`place` puts the blur where it says.**
  - At `place` -1 the centre pixel of an odd frame keeps its input value exactly.
  - At `place` 1 the edge pixels keep theirs.
  - At `place` 0.5 the output is the input mixed with the full blur by `place_weight`, to 1e-12.
- **A flat frame stays flat,** to 1e-12, at `angle` 30 and `across` 0.2, for `place` -1, 0 and 1.
- **Sizes.** On `synth.scene(640, 360)` and `synth.scene(1280, 720)` at `blur` 0.02, `angle` 60 and `across`
  0.2, take the mean absolute step between neighbours up and down and sideways, each multiplied by the
  picture's height. Each agrees between the two sizes within 5 percent, and so does the ratio of the two. The
  blur is a part of the height. (The existing `test_the_same_blur_looks_the_same_at_two_sizes` compares after a
  2 by 2 mean; either way is accepted, if it is said.)
- **Odd shapes** (1 by 1, 1 by 7, 7 by 1, 3 by 5) come back finite and in 0 to 1 at `blur` 0.05, `angle` 30 and
  `across` 0.
- **No flashing from a turning blur.**
  - The clip: the scene picture 48 times, at 24 frames a second.
  - The profile, written in the test: `visual-acuity-suppression` with `blur` 0.02, `across` 0.15, and `angle` a
    curve of 90 with a wave of period 2 and depth 90.
  - Through `render` at intensity 1, `sensorium.flash.measure` counts no more flashes in the worst block than the
    input's, and under 3 a second.
  - Give the count in the report. (The reader measured 0 at these settings, 1 at `blur` 0.03 and 1.5 at 0.05:
    the effect can make a picture flash when it turns, and the render's own count holds that.)

Break the test of each new check once and see it fail. Run the breaks with `PYTHONDONTWRITEBYTECODE=1`.
`uv run pytest` passes.

Time one frame of `synth.scene(960, 540)` at `blur` 0.02 with `across` 1 and with `across` 0.2 and `angle` 60.
Give both times in the report. The round case must not be slower than before.

## Report

`docs/reports/FX-17.md`, with:

- a sheet (JPEG under 400 KB) of the photograph (`docs/images/source.png`, 640 by 360) at `blur` 0.015 at:
  - `across` 1;
  - `across` 0.15 with `angle` 90;
  - `across` 0.15 with `angle` 45;
  - `across` 1 with `place` -1;
  - `across` 0.15 with `angle` 90 and `place` -0.8.
- the vertical-to-horizontal sharpness ratio of each, beside the reference's 0.47 to 0.58 in its bursts.
  Measure it near the way reply 026 does: the luminance (0.2126, 0.7152, 0.0722 of the sRGB-encoded values) of
  the picture reduced to 320 by 180 by 2 by 2 means, then the mean absolute step up and down over the mean
  absolute step sideways. The photograph has no label, so use the whole frame. Say that the figures are not the
  reply's method to the letter;
- the two times;
- each break, and what failed.
