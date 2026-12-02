# FX-18: sharper detail (visual acuity enhancement)

> **Status 2026-12-02:** written.

**Branch:** `fx-18-sharper-detail`, from `main`. **Worktree:** given in the brief. **For:** builder at high
effort: it changes how a picture is computed. **Budget:** one sitting. No download.

## Decides

Whether `visual-acuity-enhancement` can be built as a plain sharpening of detail, held to the same checks as the
other effects.

**Why.**
- The Effect Index has an entry: <https://effectindex.com/effects/visual-acuity-enhancement>. `docs/EFFECTS.md`
  (line 110) describes it as edges and details looking sharper, at the highest level across the whole view.
- `docs/SUBSTANCES.md` (line 79) lists it for psilocybin, LSD and mescaline. For psilocybin, line 55 says
  PsychonautWiki gives it as prominent at lower levels and suppressed as the level rises, and that the page marks
  this "citation needed".
- Reply 028 (`docs/exchange/028-a-first-lsd-draft.reply.md`, section 4, item 4) names it as a gap of `lsd-1`. In
  video 1's lysergamide state the middle of the frame stays sharp (`ctr_sh` 0.085 to 0.089 early) while the
  edges drift. No built effect sharpens.

## Files

May touch:
- new `sensorium/effects/visual_acuity_enhancement.py` and new `tests/test_visual_acuity_enhancement.py`;
- new `tests/profiles/sharpen.json` and `tests/golden/sharpen.json`, its hashes written after looking at the
  frames;
- `web/effects.json`, by the command only;
- `docs/EFFECTS.md`: the effect's row in "What is built", and in "Effects that can flash" if step 4 finds that it
  can;
- `CLAUDE.md`, only a new "What the tests prove" row;
- new `docs/reports/FX-18.md`, with its sheets as JPEG files under 400,000 bytes.

Not the page's files. The page lane ports it after this lands.

## Do

1. **The effect.** `visual-acuity-enhancement`, `index_entry = True`, with a plain title of a few words that no
   other effect has (`tests/test_effects.py` holds this). It works in linear light, on each channel:
   - `soft` is the picture blurred by a Gaussian whose standard deviation is `radius` times the frame's height.
     Use `gaussian_kernel` and `blur_axis` from `sensorium/effects/visual_acuity_suppression.py`, passes down and
     then across, so that the edge is handled as that effect handles it.
   - The sharpened picture is `linear + amount * (linear - soft)`, cut to 0 to 1.
   - With `place` other than 0, it is mixed with the input by `place_weight` from
     `sensorium/effects/stepped_copies.py`, as `visual-acuity-suppression` does. Where the weight is 0 the
     input's own numbers come back.
   - At `amount` 0 the effect returns the very array it was given.
2. **The parameters.**

   | Name | Range | Default | What it does |
   |---|---|---|---|
   | `amount` | 0 to 2 | 0 | How much of the detail is added again. 0 is the picture unchanged. |
   | `radius` | 0.0005 to 0.01 | 0.002 | The size of the detail that is sharpened, as a part of the frame's height. |
   | `place` | -1 to 1 | 0 | Where it shows: 0 everywhere, 1 the middle only, -1 the outer part only. |

   - The docstring says what each is built to. `amount` and `radius` are built to the entry. `place` is built to
     reply 028's sharp middle, which is seen in video 1 only.
   - It also says what is not built yet: sharpening that leaves out the noise of the picture, and any halo
     control.
3. **The test profile.** `tests/profiles/sharpen.json` uses the effect alone with `amount` 1.5, `radius` 0.003
   and `place` 0.5, with standing "guessed". Write its hashes with `SENSORIUM_UPDATE_GOLDEN=sharpen` on one core,
   only after looking at its frames.
4. **Flashing.** Sharpening a clip makes its small changes larger. Measure, with `flash.measure` on the uint8
   frames `render` gives:
   - the photograph (`docs/images/source.png`) panned for 12 seconds at 24 frames a second;
   - the disc clip (`sensorium synth clip`);
   - each at the top of `amount` and both ends of `radius`, against the same clip unchanged.

   Give the worst block of each. If any is higher than its input's, say by how much, and add the row in "Effects
   that can flash".

## Checks

In `tests/test_visual_acuity_enhancement.py`:

- **Unchanged.** `amount` 0 returns the very array. A flat frame comes back flat: every pixel within 1e-12 of the
  input in linear light, and the same uint8 numbers.
- **Light is kept.** On a picture whose linear values lie between 0.2 and 0.8, and with `amount` and `radius` low
  enough that nothing is cut, the mean of each channel is the input's within 1e-9. The border is mirrored by
  `blur_axis`, so the mean can move at the edges: measure over the inner part if it does, and say so.
- **An edge gets steeper.**
  - On a step from 0.25 to 0.75 in linear light, the output overshoots on the light side and undershoots on the
    dark side.
  - Each overshoot is `amount` times what `linear - soft` gives there, within 1e-9.
  - The overshoot spreads over about `radius` times the height on each side: measure where it falls to a tenth.
- **It scales with the frame.** The same step at two heights (180 and 360) gives the same overshoot at the same
  parts of the height, within one pixel of the smaller frame.
- **More amount, more detail.** On the photograph, the mean of the absolute differences between neighbouring
  pixels rises with `amount` at 0.5, 1 and 2.
- **Place.** At `place` -1 the centre pixel is the input's own numbers. At `place` 1 the edge pixels are. At 0.5
  the output is the input mixed with the sharpened picture by `place_weight`, within 1e-12.
- **Shapes.** Odd and thin frames (1 by 1, 1 by 17, 17 by 1, 3 by 5) come back finite and in 0 to 1.
- **Flashing.** The two clips of Do 4 at the top of `amount` make no block flash more than 3 times in a second.
  If a clip of Do 4 does, say so and stop for the orchestrator. Do not narrow the ranges yourself.
- **The golden.** `tests/golden/sharpen.json` is written and `tests/test_golden.py` passes.
- **Breaks.** Each new check's code is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`. Then
  `uv run pytest` passes.
- **The list.** `web/effects.json` is written again with `uv run sensorium effects --json --output
  web/effects.json`.

## Report

`docs/reports/FX-18.md`, with:
- a sheet of the photograph at `amount` 0, 0.5, 1 and 2, at two radii, and at `place` 1 and -1;
- the figures of Do 4;
- each break, and what failed;
- anything left undone or uncertain.
