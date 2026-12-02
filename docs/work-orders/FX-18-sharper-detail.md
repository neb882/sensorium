# FX-18: sharper detail (visual acuity enhancement)

> **Status 2026-12-02:** built and merged (`docs/reports/FX-18.md`); the page's port is queued with the page lane.

**Branch:** `fx-18-sharper-detail`, from `main`. **Worktree:** given in the brief. **For:** builder at high
effort: it changes how a picture is computed. **Budget:** one sitting. No download.

## Decides

Whether `visual-acuity-enhancement` can be built as a plain sharpening of detail, held to the same checks as the
other effects.

**Why.**
- The Effect Index has an entry: <https://effectindex.com/effects/visual-acuity-enhancement>. `docs/EFFECTS.md`
  (line 110) describes it as edges and details looking sharper, at the highest level across the whole view.
- `docs/SUBSTANCES.md` (line 79) lists it for LSD, psilocybin and DMT. For psilocybin, line 55 says
  PsychonautWiki gives it as prominent at lower levels and suppressed as the level rises, and that the page marks
  this "citation needed".
- Reply 028 (`git show origin/exchange:docs/exchange/028-a-first-lsd-draft.reply.md`, section 4, item 4) names it
  as a gap of `lsd-1`. In video 1's lysergamide state the middle of the frame stays sharp (`ctr_sh` 0.085 to
  0.089 early) while the edges drift. No built effect sharpens.

## Files

May touch:
- new `sensorium/effects/visual_acuity_enhancement.py` and new `tests/test_visual_acuity_enhancement.py`;
- new `tests/profiles/sharpen.json` and `tests/golden/sharpen.json`, its hashes written after looking at the
  frames;
- `tools/readme_pictures.py`, only its `SETTINGS` (Do 5);
- `docs/images/effects.jpg`, made again by that script, and the alt text of its picture in `README.md`;
- `web/effects.json`, by the command only;
- `docs/EFFECTS.md`: the effect's row in "What is built", and in "Effects that can flash" if Do 4 finds that it
  can;
- `CLAUDE.md`, only a new "What the tests prove" row;
- new `docs/reports/FX-18.md`, with its sheets as JPEG files under 400,000 bytes.

Not the page's files. The page lane ports it after this lands.

## Do

1. **The effect.** `visual-acuity-enhancement`, `index_entry = True`. Give it a plain title of a few words that
   no other effect has, such as "Sharper detail" (`tests/test_effects.py` holds this). It works in linear light,
   on each channel:
   - `linear` is `srgb_to_linear` of the frame.
   - `soft` is `linear` blurred by a Gaussian whose standard deviation is `radius` times the frame's height.
     Use `gaussian_kernel` and `blur_axis` from `sensorium/effects/visual_acuity_suppression.py`, a pass down and
     then a pass across. `blur_axis` repeats the border pixel.
   - `sharp` is `np.clip(linear + amount * (linear - soft), 0, 1)`. The cut comes before `linear_to_srgb`,
     since the sum can fall below 0.
   - With `place` 0, the output is `np.clip(linear_to_srgb(sharp), 0, 1)`.
   - With `place` other than 0, `weight = place_weight(h, w, place)` from `sensorium/effects/stepped_copies.py`.
     The cut picture is mixed in linear light, `linear + weight * (sharp - linear)`, then encoded and cut as
     above. Where the weight is 0 the input's own numbers come back, `np.where(weight > 0.0, out, frame)`, as
     `visual-acuity-suppression` does.
   - At `amount` 0 the effect returns the very array it was given.
2. **The parameters.**

   | Name | Range | Default | Strength | What it does |
   |---|---|---|---|---|
   | `amount` | 0 to 2 | 0 | yes (`strength=True`) | How much of the detail is added again. 0 is the picture unchanged. |
   | `radius` | 0.0005 to 0.01 | 0.002 | no | The size of the detail that is sharpened, as a part of the frame's height. |
   | `place` | -1 to 1 | 0 | no | Where it shows: 0 everywhere, 1 the middle only, -1 the outer part only. |

   - The docstring says what each is built to. `amount` and `radius` are built to the entry. `place` is built
     to reply 028's sharp middle, which is seen in video 1 only.
   - It says that the lowest `radius` changes little on frames under about 600 rows. There the Gaussian is
     narrower than a third of a pixel, and the blur barely moves a pixel. It is kept for large frames.
   - It says what is not built yet: sharpening that leaves out the picture's own noise, and any control of the
     halo.
3. **The test profile.** `tests/profiles/sharpen.json` is in the shape of `tests/profiles/smear.json`:
   - `name` "sharpen", `"class": "test"`, an `about`, and the effect alone with standing "guessed";
   - `amount` `[[0, 0], [1, 1.5]]`;
   - `radius` held at 0.005 (`[[0, 0.005], [1, 0.005]]`), so that the change can be seen on the test pictures;
   - `place` held at 0.5.

   Write its hashes with `SENSORIUM_UPDATE_GOLDEN=sharpen` on one core, only after looking at its frames.
4. **Flashing.** Sharpening a clip makes its small changes larger. Measure through `render(frames, profile, 1.0,
   fps=24)`. The profile has the effect alone, at `amount` 2 (`[[0, 0], [1, 2]]`). The count is `flash.measure`
   on the uint8 frames `render` gives, against the same clip unchanged. Use two clips:
   - **The pan.** `docs/images/source.png` (640 by 360), a window of 480 by 270 at row 40, frame `i` of 288 at
     `x = int(160 * i / 287)`, at 24 frames a second.
   - **The disc.** `synth.disc()` (`sensorium synth disc`), 24 frames of 120 by 160, at 24 frames a second.

   Measure each at `radius` 0.003 and 0.01. Give the worst block of each, and the input's. If the effect's is
   higher than the input's, say by how much and add the row in "Effects that can flash".
5. **The README's grid.** `tools/readme_pictures.py` stops when an effect has no setting.
   - Add `"visual-acuity-enhancement": {"amount": 1.0, "radius": 0.003}` to `SETTINGS`. The reader measured a
     change of 12.7 levels on the photograph against the script's `LEAST_CHANGE` of 4.
   - Make `docs/images/effects.jpg` again with the script. It must stay under 400,000 bytes; `tests/test_readme.py`
     checks this.
   - Change the README's alt text from fifteen pictures to sixteen, with a few words for the new one.

## Checks

In `tests/test_visual_acuity_enhancement.py`. Every figure is in linear light (`srgb_to_linear` of the output)
unless it says otherwise.

- **Unchanged.** `amount` 0 returns the very array. A flat frame comes back flat at `amount` 2, `radius` 0.01:
  the same uint8 numbers, for greys 0, 1, 128, 254 and 255.
- **Light is kept.** Use a frame of 108 by 192 whose middle holds random values from 0.2 to 0.8, round which a
  flat band of 0.5 is wider than the kernel's reach (`ceil(4 * sigma)` pixels). Work at `amount` 0.3 and
  `radius` 0.005, where nothing is cut. The mean of each channel over the whole frame is the input's within
  1e-12. This is how `tests/test_visual_acuity_suppression.py` holds the light where the border is one colour.
- **An edge gets steeper.** A step from 0.25 to 0.75, across the frame, at 360 rows, at `amount` 0.5 and
  `radius` 0.01:
  - the output overshoots above 0.75 on the light side and undershoots below 0.25 on the dark side;
  - each pixel is `linear + 0.5 * (linear - soft)` within 1e-9, with `soft` from the module's own blur;
  - the first pixel whose overshoot is at most a tenth of the first pixel's falls at 1.65 times `radius` times
    the height from the edge, give or take one pixel.
- **The cut.** The same step at `amount` 2 and `radius` 0.01 is cut: the pixel next to the edge is exactly 1 on
  the light side and exactly 0 on the dark side.
- **It scales with the frame.** The same step at 180 and at 360 rows, at `amount` 0.5 and `radius` 0.01. The
  place where the overshoot falls to a tenth, as a part of the height, is the same within one pixel of the
  smaller frame. Do not compare the overshoot's size: the first pixel lies at a different part of a pixel at the
  two sizes.
- **More amount, more detail.** On the photograph at `radius` 0.002, the mean of the absolute differences between
  neighbouring pixels rises at each step of `amount` from 0 to 0.5, 1 and 2. The reader measured 0.1318, 0.1796,
  0.2204 and 0.2806.
- **Place.** On a frame of 61 by 101 of random uint8 values, at `amount` 1 and `radius` 0.01:
  - at `place` -1 the centre pixel has the input's own numbers;
  - at `place` 1 every pixel on the four edges does;
  - at `place` 0.5 the output's linear values are `linear + place_weight(61, 101, 0.5) * (sharp - linear)`,
    within 1e-9, with `sharp` the cut picture.
  - The centre is only exact on a frame whose sides are odd, so use this one.
- **Shapes.** Odd and thin frames (1 by 1, 1 by 17, 17 by 1, 3 by 5) come back finite and in 0 to 1, at `place`
  -1, 0, 0.5 and 1, at `amount` 2.
- **Flashing.** The two clips of Do 4 at `amount` 2 and `radius` 0.01 have a worst block no higher than the
  input's, and no block flashes more than 3 times in a second. If either fails, say so and stop for the
  orchestrator. Do not narrow the ranges yourself.
- **The golden.** `tests/golden/sharpen.json` is written and `tests/test_golden.py` passes.
- **The README.** `tests/test_readme.py` passes with the new grid.
- **Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`. Then
  `uv run pytest` passes.
- **The list.** `web/effects.json` is written again with `uv run sensorium effects --json --output
  web/effects.json`.

## Report

`docs/reports/FX-18.md`, with:
- a sheet of the photograph at `amount` 0, 0.5, 1 and 2, at `radius` 0.002 and 0.005, and at `place` 1 and -1;
- the figures of Do 4;
- the size of `docs/images/effects.jpg` before and after;
- each break, and what failed;
- anything left undone or uncertain.
