# FX-16: a contrast curve, and an enlargement wider than it is tall

> **Status 2026-12-02:** written, read by `sn-reader` and mended.

**Branch:** `fx-16-contrast-and-widen`, from `main`. **Worktree:** given in the brief. **For:** builder (Opus 5.5
at high effort: it changes how a picture is computed). **Budget:** one sitting. No download.

## Decides

Whether the two things the ketamine replies put near the top of what no built effect can reach can be drawn:

1. **Contrast that rises as the picture darkens.** In the first reference video's ketamine state the picture
   darkens while its contrast rises: the spread of luminance goes up by about 36 percent while the mean falls by
   22 to 25 percent (`docs/exchange/019-ketamine-3-beside-its-reference.reply.md`, section 3, item 1, and section
   4, "What cannot be reached", item 1; `docs/exchange/020-ketamine-4-beside-its-reference.reply.md`, row 1 and
   section 4, item 1; measured by the second model from the files). `brightness-alteration` multiplies the light,
   which lowers the spread as it darkens. Standing: seen in video 1 only. The Effect Index has no entry about
   contrast (checked 2026-12-02: none of its visual entries is about contrast, and the brightness alteration
   entry does not mention it), so this is a new effect with a plain name, `contrast`, marked
   `index_entry = False`. At the top of its range it raises the spread of the photograph's luminance by about 16
   to 19 percent on its own (the reader's figures); the reference's figures need the darkening of
   `brightness-alteration` beside it, in a profile. Say so in the docstring.
2. **An enlargement wider than it is tall.** In the same video the ketamine state is enlarged 3.5 percent
   sideways and 2.6 percent up and down at 8 seconds, and the deliriant state 5.6 and 3.7 percent at 14 seconds
   (`docs/REFERENCES.md`, "How the footage is moved", measured by the orchestrator with `tools/warp_pair.py`).
   `magnification` enlarges evenly. It gets a parameter `widen`.

The page's versions are not part of this order: the page lane ports them after it merges. Until then the page
lists `contrast` as not in the page yet, and its `magnification` shows a `widen` slider that does nothing, as
FX-15's `rays` did before WB-14. That is accepted.

## Files

May touch: new `sensorium/effects/contrast.py`, `sensorium/effects/magnification.py`, new
`tests/test_contrast.py`, `tests/test_magnification.py`, `tools/readme_pictures.py` (only its `SETTINGS`), new
`tests/profiles/contrast.json` and
`tests/profiles/widen.json` with their files in `tests/golden/`, `web/effects.json` (written by `uv run sensorium
effects --json` and by nothing else), `docs/EFFECTS.md` (the table "What is built", a section for `contrast`,
and `magnification`'s row and section), `CLAUDE.md` (only the "What the tests prove" rows of the test files you
add or change), new `docs/reports/FX-16.md` and its pictures as JPEG files under 400 KB. Nothing else.

## Do

### 1. `contrast`

A new effect in `sensorium/effects/contrast.py`, registered like the others.

- **Parameters:**
  - `amount`, from -1 to 1, default 0, the strength parameter: the slope of the curve at `pivot` is
    `2 ** amount`. At 1 the tones next to `pivot` are spread twice as far apart, at -1 half as far.
  - `pivot`, from 0.2 to 0.8, default 0.5, a character parameter: the sRGB-encoded value that the curve leaves
    where it is.
- **The curve,** a function `curve(v, amount, pivot)` in the module that the test imports, applied to each
  channel's sRGB-encoded value `v` in 0 to 1 (not in linear light: contrast is judged on lightness as seen). With
  `k = 2 ** amount - 1` and `bias(t) = t / (k * (1 - t) + 1)`:
  - for `v <= pivot`: `pivot * bias(v / pivot)`;
  - for `v > pivot`: `1 - (1 - pivot) * bias((1 - v) / (1 - pivot))`.
  It keeps 0 at 0, 1 at 1 and `pivot` at `pivot`, rises everywhere (its slope is `(k + 1) / (k * (1 - t) + 1) ** 2`,
  above 0 since `k > -1`), never leaves 0 to 1, and has the slope `2 ** amount` at `pivot` from both sides.
  `curve` returns `v` itself when `amount` is 0 (the two halves round-trip exactly only at `pivot` 0.5).
  Compute each half on a clipped argument (`np.minimum(v / pivot, 1)` and `np.minimum((1 - v) / (1 - pivot), 1)`)
  so that the half `np.where` throws away never divides by 0.
- At `amount` 0 the effect returns the very array it was given (`return frame`), as `brightness-alteration`
  does at `stops` 0.
- `flicker` stays False. It has no time of its own; a profile's wave on `amount` is the only way it changes, and
  the render's own count of flashing holds that.
- Its docstring says what it is built to (the first reference video's ketamine state, as the second model
  measured it, seen in that video only), that it raises the colourfulness of a picture as it raises contrast
  (the curve acts on each channel), what is not built (contrast that differs across the picture, a curve that
  follows the picture's own mean), and that nobody has rated it.

### 2. `magnification`'s `widen`

- A parameter `widen`, from 0.5 to 2, default 1, a character parameter: how much more the picture is enlarged
  sideways than up and down. The read becomes `px = cx + (x - cx) / (1 + zoom * widen)` and `py` as now.
- At `widen` 1 every pixel is what it is now, bit for bit, at every `zoom`, so `tests/profiles/magnification.json`
  keeps its hashes.
- The docstring's figures: 3.5 against 2.6 percent (a `widen` of about 1.35) for the ketamine state, 5.6
  against 3.7 (about 1.5) for the deliriant state, measured from the files. Say that these are one video's.

### 3. Test profiles and hashes

- `tests/profiles/contrast.json`: `contrast` with `"amount": [[0, 0], [1, 1]]` and `"pivot": [[0, 0.45], [1,
  0.45]]`, in the shape of `tests/profiles/rays.json`, its `name` the file's stem.
- `tests/profiles/widen.json`: `magnification` with `"zoom": [[0, 0], [1, 0.2]]` and `"widen": [[0, 1.5], [1,
  1.5]]`, the same way.
- `tools/readme_pictures.py`: add `"contrast": {"amount": 1.0}` to `SETTINGS` (its `check_table` stops for an
  effect with no setting, and `tests/test_readme.py` runs it). Making `docs/images/effects.png` again is not part
  of this order.
- Write their hashes with `SENSORIUM_UPDATE_GOLDEN=contrast` and `=widen` (`CLAUDE.md`, "Commands"), after
  looking at the frames. No other profile's hash may move.

### 4. Documents

`docs/EFFECTS.md`: a row and a section for `contrast` (what it does to the picture, its standing, what is not
built), and `magnification`'s row and section given `widen`. `web/effects.json` written again by the command.

## Checks

`tests/test_contrast.py`:

- `curve` at `amount` 0 is `v` to the last bit over 4096 values from 0 to 1, at `pivot` 0.2, 0.45, 0.5 and 0.8,
  and the effect returns the very array it was handed.
- 0 stays 0, 1 stays 1 and `pivot` stays `pivot` (to 1e-12), for `amount` -1, -0.5, 0.5, 1 and `pivot` 0.2, 0.5,
  0.8.
- The slope at `pivot` from each side, from a one-sided difference of 1e-6, is `2 ** amount` to 1e-4.
- The curve rises everywhere (each of 4096 values is above the one before) and stays in 0 to 1.
- On `docs/images/source.png`, at the default `pivot`, the spread (standard deviation) of luminance (of the
  sRGB-encoded values, weights 0.2126, 0.7152 and 0.0722) rises for `amount` 0.5 and 1 and falls for -0.5 and -1.
  (At `pivot` 0.8 it does not on this photograph.) A flat frame at `pivot` comes back unchanged.
- No warning is raised at `amount` -1 and 1 for `pivot` 0.2, 0.5 and 0.8 (`warnings` turned into errors).
- Repeatable, writes into nothing, and finite on odd and thin shapes (`tests/test_effects.py` does part of this
  by itself; do not repeat what it does).

`tests/test_magnification.py`, changed and added to:

- Two tests change with the parameter: `enlarged()` (line 24) hands the effect `{"zoom": zoom}` alone, so it hands
  `widen` 1 as well, and `test_it_has_one_strength_parameter_and_nothing_steady` (lines 29 to 32) names `widen`
  (0.5 to 2, default 1, neither strength nor steady). The effect reads `values["widen"]` like every other.
- At `widen` 1 the pixels equal those of the effect without the parameter (keep a copy of the old function in the
  test to compare) for three values of `zoom` on both test pictures.
- At `zoom` 0.2 and `widen` 1.5 (1.3 sideways, 1.2 up and down), dots at offsets (20, 10) and (-30, -20) from the
  centre land at (26, 12) and (-39, -24), whole pixels, as in
  `test_a_point_moves_out_from_the_centre_in_proportion`.
- A flat frame stays flat to the last bit at `widen` 0.5 and 2.

The test of each new check is broken once and seen to fail, with `PYTHONDONTWRITEBYTECODE=1`. `uv run pytest`
passes. Render the photograph through each new test profile at intensity 0.5 and 1 and look at it.

## Report

`docs/reports/FX-16.md`, with a sheet (JPEG under 400 KB) of the photograph at `amount` -1, 0, 0.5 and 1, and at
`widen` 1 and 1.5 with `zoom` 0.2. The spread and mean of luminance at each `amount` on the photograph. Each break
and what failed.
