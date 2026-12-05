# FX-38a: no mirrored strip at the border, grain that keeps the mean light, and the jolt at the end of a rise

Order: `docs/work-orders/FX-38-the-oldest-faults-in-the-picture.md`, its first half: item 1 (fault 4), item 2
(fault 5), the first half of item 5 (fault 8) and item 6 (faults 1 and 3, a paragraph). Branch `fx-38a`, from
`ccr-3336c323-o8d9o0`. Built by a builder, round 1. Items 3 and 4 and fault 9 are other orders' and were not touched.
Nobody has rated any picture here. Every figure is measured unless it says otherwise, and the two new constants
(`FEATHER`, and `KEEP` with `REACH`) are guessed.

## What was built

| Part | Where |
|---|---|
| Grain laid on in linear light (fault 5) | `sensorium/effects/visual_noise.py` (`lay`, `srgb_slope`, `REACH`, `KEEP`), `web/effects/visual-noise.js`, `web/effects.json` written again by the command (the text of `amount`) |
| A read beyond the frame drops out (fault 4) | `sensorium/warp.py` (`inside`, `FEATHER`), `web/lib/warp-glsl.js` (`insideWeight`, `FEATHER`); used by `double_vision.py`, `stepped_copies.py`, `chromatic_aberration.py`, `nystagmus.py` and their four page modules |
| Tests | `tests/test_frame_edge.py` (new), `tests/test_visual_noise.py` (three new tests, the formula tests rewritten to the new rule), and tests rewritten where they pinned the old edge or the old grain: `test_mist_and_patches.py`, `test_stepped_copies.py`, `test_chromatic_aberration.py`, `test_nystagmus.py`, `test_double_vision.py`, `web/tests/ported.test.mjs`, `web/tests/stepped-copies-rays.test.mjs` |
| Hashes written again | `noise` (grain); `clear-copies`, `clear-fringes`, `copies`, `fringes`, `double`, `nystagmus` (edge). The drafts' hashes (`deliriants-draft`, `dmt-draft`, `ketamine-draft`, `lsd-draft`, `psilocybin-draft`) were written again in the two commits and then deleted by the merge of the base, which dropped them (HK-02) |
| Documents | `docs/EFFECTS.md` (the effects' rows and sections, faults 4, 5 and 8 in the table), `docs/TESTS.md`, `web/README.md` |
| Frames | `docs/reports/FX-38a/` |

Two commits, one a fault: `a0476e4` (fault 5) and `7dd69de` (fault 4). This report and the rise's frames are a third.

## Fault 5: grain that lifts the shadows

### What was wrong

The grain was added to each sRGB-encoded value and then held to 0 to 1. Grain below black was cut off and grain above
it kept. Measured on the code before this order, at `amount` 0.3 on `web/photo.png` (512 by 288): the mean
luminance in linear light rose by 61 percent. On flat greys the mean light rose 27 times at 0.02, 5.5 times at 0.1 and
41 percent at 0.5, and fell by 16 to 20 percent at 0.95 and 0.99.

### What it does now

Each channel's light `L` gets `a * g`. `g` is the grain as before (a mean of 0, a spread of 1), held to `REACH` (3)
spreads either way. The grain is symmetric about 0, so holding it both ways keeps its mean at 0. About one cell in a
thousand reaches further. `a` is `amount` turned into linear light at the pixel's level, that is `amount` times the
slope of the sRGB curve there. It is held so that a pixel keeps `KEEP` (a fifth) of its light and of its room to white:
`a <= (1 - KEEP) * min(L, 1 - L) / REACH`. So the grain never reaches black or white and is never cut off. `patchy`
multiplies the spread after that hold, so patches still show at any amount.

Measured after: the mean light of flat greys from 0.02 to 0.99 at `amount` 0.3 is within 0.003 percent of the input's,
and the photograph's within 0.04 percent (grey and coloured grain). Black and white come back unchanged.

### Why a fifth is kept

My first version held the grain only to 2.5 spreads of room, so a grain could take a light pixel almost to black.
The page then differed from the Python by 3 levels where the grain came after another effect. Near black the sRGB curve
is steep, so the page's sub-level floating-point differences in the frame it was handed grew up to about 19 times
there. Holding each pixel to a fifth of its light keeps that growth to about 2.5 times. The page is within 1 level
of the Python on every grain test since.

### What it costs to the look

Grain whose mean change is 0 cannot go far below a dark level, so it is much fainter in the shadows than it was. On
the photograph, which is mostly dark, `amount` 0.3 now looks like light grain in the mid-tones, where before it
was heavy static that lifted the whole picture. At a grey of 0.5 the grain is what it was up to `amount` of about 0.06,
and above that the room holds it. Most of the top of `amount`'s range now changes little except in light mid-tones. The
drafts use 0.055 or less, where middle tones are near unchanged. A picture of full-size crops of
the photograph's top left stood here until 2026-12-05; it showed a name the project no longer uses. Its rows:

| Row | Before | After |
|---|---|---|
| `amount` 0.06 | fine grain, shadows a little lifted | fine grain in the light parts, shadows dark |
| `amount` 0.3 | heavy speckled static over everything, the whole picture greyed and lifted | faint grain, shadows and colour as in the input |
| `deliriants-draft` at 1 | grey picture with grain, darks lifted | the same grain in the greys, darks darker |

A grain that stays strong in the shadows while keeping the mean (sparse bright specks, like light that counts in
photons) would need grain that is not symmetric. It is not built.

## Fault 4: mirrored bands at the borders

### The choice, and why it is neither offered remedy

The order offered two remedies: hold the edge's pixel, or enlarge the picture by just what the shift needs. Neither
fits all four effects.

- Holding the edge pixel is what the mirror replaced. The code's own comments in `double-vision` and
  `chromatic-aberration` say it drew a streaked band down each side. It would swap a folded strip for a streaked one.
- Enlarging the picture conflicts with `clear` in `chromatic-aberration` and `stepped-copies`, whose text and tests
  say the middle is the input exactly. It would also breathe with any wave on `reach` (the psilocybin draft has one of
  4.3 seconds). For stepped copies along rays at the psilocybin draft's reach, an enlargement that keeps every read
  inside comes to about 1.28. In a profile, the enlargements of several effects would multiply.
- I tried enlarging on `nystagmus`, the one effect where it fits (no clear middle). It gives a clean edge, but it
  resamples and softens the whole picture on every frame, a still included, to hide a strip of about 9 pixels at one
  edge. It also broke most of the effect's exact tests (a still was no longer the input). See
  `docs/reports/FX-38a/nystagmus-remedies.jpg`: the input, the mirror, the enlargement and the remedy kept, at 4 times,
  at the left edge just before a snap.

So I chose one remedy for all four, not in the order's list: **a read beyond the frame drops out.**
`inside(x, y)` in `sensorium/warp.py` is 1 anywhere inside the frame and falls evenly to 0 over `FEATHER`
(a hundredth of the fitted height, never under a pixel) beyond its edge. The share the read would have had goes to
what is inside:

| Effect | Where the lost share goes |
|---|---|
| `double-vision` | the other copy (the two shares are made to add up to one again); the input's own light where neither copy reads inside, which only a frame far taller than wide can reach |
| `stepped-copies` | the picture itself (`(1 - share) * L + share * (copies + lost * L)`) |
| `chromatic-aberration` | the input's own red or blue, mixed in linear light (`fade_in`, as the clear middle does) |
| `nystagmus` | the pixel's own light, unmoved: the strip that slides in at the trailing edge shows the picture standing still |

A read inside the frame is not touched. Pixels whose reads all lie inside keep their bits: the stepped copies' sum
is written so that `lost` is exactly 0 there. That is what lets the page's test of `rays` 0 against the module as it
was still compare bit for bit on those pixels.

What it costs: content within a feather of the edge still shows a faint, fading fold, at most a hundredth of the
fitted height wide. In `nystagmus` the trailing strip is the unmoved picture, so content there is shown twice across a
soft seam. In `double-vision` the strip is one copy at full strength.

### Measured

`tests/test_frame_edge.py`: a grey frame of 320 by 180 with a white line 4 pixels in from each side, at each effect's
top. At the place where the mirror put a copy of the line, the frame is grey to 1e-9. The copies that lie inside are
there. Each of the four tests fails on the code before this order, run with the old four files restored and
`PYTHONDONTWRITEBYTECODE=1`. On the photograph, every pixel the change moved in the four drafts lies within 22 pixels
of the border (psilocybin-draft 2786 pixels, lsd-draft 2674, dmt-draft 1179, ketamine-draft none over 1 level).

### Frames

- `docs/reports/FX-38a/edges.jpg`: the left 128 pixels of the photograph at each effect's top, before and after.
  Double vision: before, the tree trunk is mirrored into the left edge; after, one copy runs to the edge. Stepped
  copies (reach 0.2, solidity 0.8): before, a blurred folded band about 40 pixels wide; after, the picture is sharp at
  the edge and the copies fade in. Fringes (spread 0.05): little visible difference at this size. Nystagmus: before, a
  mirrored strip of about 9 pixels; after, the unmoved picture.
- `docs/reports/FX-38a/edges-corner.jpg`: the top-left 48 by 72 of the same, at 2.6 times.
- `docs/reports/FX-38a/drafts.jpg`: the psilocybin, LSD, ketamine and DMT drafts at intensity 1, before and after. The
  changes are only at the borders.

## Fault 8: the jolt at the end of a rise

Not reproduced. `magnification` with `zoom` from 0 to 0.5 and `--rise 3`, at 24 frames a second, measured frame by
frame from the place of a soft vertical line 200 pixels in from the left of a 640 by 360 frame:

| seconds | zoom intended | zoom measured | speed intended | speed measured |
|---|---|---|---|---|
| 2.000 | 0.3704 | 0.3705 | 0.2198 | 0.2175 |
| 2.250 | 0.4219 | 0.4219 | 0.1840 | 0.1849 |
| 2.500 | 0.4630 | 0.4629 | 0.1342 | 0.1358 |
| 2.750 | 0.4902 | 0.4900 | 0.0705 | 0.0741 |
| 2.833 | 0.4955 | 0.4955 | 0.0462 | 0.0496 |
| 2.917 | 0.4989 | 0.4988 | 0.0204 | 0.0209 |
| 3.000 | 0.5000 | 0.5000 | 0.0000 | 0.0000 |

The enlargement follows `s(x) = x * x * (3 - 2 * x)` within 0.00024 at every frame. Its speed falls evenly to 0 at
3 s. The largest change of speed between two frames is at 0.46 s, at the start. The page's come-up (`comeUp` in
`web/lib/profile.js`) uses the same formula. The clip was rendered through the command line (`out/`, not committed):
a quarter of a window flashes at most 1.0 a second, the whole frame 0.0. `docs/reports/FX-38a/rise.jpg` shows its
frames at 2.5, 2.75, 3.0 and 3.25 s.

My reading, not checked: at 4 frames a second the second model saw the last steps of the enlargement at 2.5, 2.75 and
3.0 s as 0.016, 0.010 and then nothing. That can look like a stop. The zoom's peak speed of 0.25 a second at 1.5 s is
brisk, so the ease over the last second is short beside it. A rise that eases out over longer (a curve with a longer
tail) would answer it, if the owner sees the same.

## Item 6: carrying a pattern with the picture's movement (faults 1 and 3)

Not built; a proposal. The rosettes of `symmetrical-texture-repetition` and the eddies of `drifting` are drawn in
screen coordinates, so they stay still while the picture slides. To carry them, each effect would look up its pattern
at a pattern coordinate that moves with the picture.

1. Measure the picture's movement between frames: a dense optical flow at a quarter or an eighth of the frame's size.
   A pyramid of block matching or of Lucas and Kanade's method needs only additions, multiplications and a small
   solve per pixel, so the Python and a shader could share one method.
2. Keep a texture of pattern coordinates (two floats a pixel), first set to the pixel's own place. Each frame, move it
   along the flow: read last frame's coordinates at the point the flow says this pixel came from.
3. Carried coordinates stretch and tear over time and where things come out from behind others. So keep two such
   textures half a period apart, each reset to the pixel's own place once a period (2 to 4 seconds, guessed), and mix
   them by a triangle weight so that neither reset shows. This is the two-phase advection used to carry textures on
   flowing water. Where the flow fails (a cut, a fast pan), a check that the flow forward and back agree could fall
   back to the screen.
4. Any effect that draws a pattern from the lattice then reads it at the carried coordinate instead of `(x, y)`.

What it would cost in the page: one pyramid of the flow (about 3 levels, 2 to 4 passes each, at an eighth of the
frame's size), and two full-size passes to carry the two coordinate textures. That is roughly the cost of the
`drifting` effect again on every frame, and the reading of each pattern stays the same. What it costs to the rules:

- It keeps state across frames, as `tracers` does. Seeking in the page would need the frames of up to one period
  before the point sought, or a reset there.
- The graphics card's flow would not match the Python's bit for bit. So it would land in the page first as a
  prototype (HK-02), held to the Python within 2 levels only where the flow agrees, and its own flash count would
  need measuring on moving clips. A pattern carried with the picture should flash less than one fixed to the screen,
  since the picture no longer slides through it. That is untested.
- It is repeatable: the flow depends only on the frames.

## Checks

| Check | Command | Its last line |
|---|---|---|
| Quick tests and those of every file touched | `uv run pytest -q tests/test_effects.py tests/test_profile.py tests/test_render.py tests/test_golden.py tests/test_web_manifest.py tests/test_readme.py tests/test_rules.py tests/test_progress.py tests/test_double_vision.py tests/test_double_vision_wander.py tests/test_stepped_copies.py tests/test_chromatic_aberration.py tests/test_nystagmus.py tests/test_warp.py tests/test_frame_edge.py tests/test_file_sizes.py` | all passed |
| Grain tests | `uv run pytest -q tests/test_visual_noise.py tests/test_mist_and_patches.py` | all passed, the flash counts of the grain included |
| The new edge tests fail on the old code | the four effect files from `HEAD` before 7dd69de, `PYTHONDONTWRITEBYTECODE=1 uv run pytest -n 0 -p no:cacheprovider tests/test_frame_edge.py` | 4 failed (the four effects), 4 passed |
| The page within 2 levels | `node --test web/tests/noise.test.mjs web/tests/patches.test.mjs web/tests/ported.test.mjs web/tests/clear.test.mjs web/tests/nystagmus.test.mjs web/tests/stepped-copies-rays.test.mjs web/tests/stepped-copies.test.mjs` | `# pass 300`, `# fail 0` for the last five; 23 and 23 for the first two |
| Intensity 0 is the input | each effect's early return is unchanged; `tests/test_render.py` and the effects' own tests | passed |
| The flash counts | the flash tests in `test_visual_noise.py`, `test_mist_and_patches.py`, `test_nystagmus.py` and `test_stepped_copies.py` | passed unchanged |
| CI | the `tests` workflow on the branch's head | see the message to the orchestrator |

Scanned: the branch's diff and its commit messages hold no personal details, no dosing figures, no one else's work and
no pictures of people. All committed pictures are renders of the repository's own `web/photo.png` and come to under
400,000 bytes each.

## Not done or not verified

- The rating page's full set (`web/rate/sets/ketamine-1.json`, `web/rate/parity.png`) was not made again. Its sides
  render `ketamine-draft` and `psilocybin-draft`, whose borders this order changed. The short set made again with this
  branch's code has the same Python flash figures as the one on record, and the page's rating tests pass against the
  full set's parity frame (within 2 levels).

- Nobody has looked at the new grain or the new edges in motion. I looked at still frames only.
- The page's grain at `amount` 0.3 on a dark picture is now faint. Whether the owner wants grain that stays strong in
  the shadows is a question for them (above, "What it costs to the look").
- The cases in `web/tests/ported.test.mjs` that showed the mirror folding several times now show the input coming back,
  because those effects no longer read the mirror. The mirror's many folds are still used by `drifting`, `recursion`,
  `jolts` and others. No page test now drives a shift of several picture widths through it.
- `docs/EFFECTS.md`'s figures for the grain's flashing on small frames were measured with the grain before this order.
  The tests that count them pass with the new grain, which is smaller.
