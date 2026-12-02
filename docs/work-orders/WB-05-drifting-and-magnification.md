# WB-05: drifting and magnification in the page

> **Status 2026-12-02:** written, not started.

**Branch:** `wb-05-drifting-and-magnification`, from `lane-page`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one long sitting. No download. If the budget runs out, stop after an effect that passes and
report which is done. Magnification first: it is the smaller.

## Decides

Whether the page can draw the two effects built in Python after WB-03, so that the next profiles (the ketamine
profile's second version, with a slow enlargement, and the psychedelic profiles, with drifting) can be drawn in
the page as soon as they are written. Today `effects.json` lists both and the page has no module for either, so a
profile that names one is marked as one the page cannot draw.

## Files

May touch: new modules `web/effects/magnification.js` and `web/effects/drifting.js`, and `web/effects/index.js`;
new shader helpers in `web/lib/` (new files only); a new `readFloats(texture)` beside `readback` in
`web/lib/gpu.js` if step 2 needs one, and nothing else in that file; `web/README.md` (the effects table and its
notes); new test files in `web/tests/` and new helper files there; `web/tests/noise_seed.py` (step 3);
`CLAUDE.md` (the table of what the tests prove, and the line under "Start here" that counts the page's
effects); `docs/reports/WB-05.md` and `docs/reports/WB-05/`.

May not touch: `web/lib/render.js`, `web/lib/api.js`, `web/app.js`, `web/lib/profile.js`, `web/lib/video.js`,
`web/index.html`, `web/style.css`, any other effect module, `web/effects.json`, anything under `sensorium/`,
`tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`. If one must change, stop and report.
Another builder is adding tracers at the same time and changes `web/lib/render.js`, `web/lib/api.js`,
`web/app.js`, `web/effects/index.js` and the `CLAUDE.md` table. Keep your lines in the last two apart from theirs.

## Do

### 1. Magnification

The reference is `sensorium/effects/magnification.py`, built to <https://effectindex.com/effects/magnification>
and to `docs/REFERENCES.md`, "How the footage is moved". In this project's words: the picture is enlarged about
its centre, so things look closer and the outer part of the frame is lost past its edges. Do what the Python
does, number for number: the read at `c + ((x, y) - c) / (1 + zoom)` with `c` the centre `((width - 1) / 2,
(height - 1) / 2)`, the read held inside the frame, the mix of the four pixels in linear light (the to-linear pass
and `sampleMirrored` of `web/lib/warp-glsl.js` serve, since the read never leaves the frame), and the result held
between the lowest and highest of the four input pixels it was read from, per channel, in the input's own
sRGB-encoded numbers, as the last lines of `apply` do. That hold is what keeps a flat frame flat to the last bit.

### 2. Drifting

The reference is `sensorium/effects/drifting.py`, with `sensorium/lattice.py` and `sensorium/warp.py`, built to
<https://effectindex.com/effects/drifting>, the flowing kind only. In this project's words: small slow eddies carry
the picture along, more toward its edges, and smear it into short strokes. Do what the Python does, number for
number:

- The lattice: `grain_hash` is the visual noise's hash, which the page has as `HASH_GLSL` in
  `web/effects/visual-noise.js`. Move that text to a shared helper in `web/lib/` that both modules import, with
  no change to it, so that `web/tests/noise.test.mjs` still reads it. Then `height` and `slope` as in
  `lattice.py`, with lattice coordinates cut to unsigned 32 bits as `_wrapped` does (a negative coordinate
  hashes as its 32-bit wrap).
- The flow: the two octaves of `OCTAVES` with their offsets of 17 and 31 lattice steps, the step of time
  `seconds * speed / rel` with its smooth mix of two sets and the factor that keeps the length, the turn of the
  slope (`dv`, `-du`), and `FLOW_SCALE`. Copy each constant once, with a comment naming the Python one.
- `edge_weight`, with its rule above `reach` 0.5.
- Pixels with a weight of 0 keep the input's own texel.
- The carry, read mirrored at the edges with `sampleMirrored`, in linear light.
- The strokes: the mean of an odd number of reads along the stroke. The number of reads is the Python's,
  `max(3, ceil(2 * longest) | 1)`, where `longest` is the longest stroke **anywhere in the frame**. So the page
  needs the frame's longest stroke before it draws: work out the stroke's length in a pass, reduce it to its
  largest on the graphics card, and read that one number back (`readFloats`). Where `2 * longest` lies within
  0.001 of a whole number the page's count may differ from the Python's; say so in a comment, and nowhere else is
  a difference in the count allowed.
- A still picture is the frame at 0 seconds, as in the Python.
- The seed: drifting draws one, as visual noise does (`self.seed = int(context.rng.integers(0, 2**31))`). The
  module takes it from `create`'s `seed`, which the page fills with its own default when none is given.

### 3. The seed helper

`web/tests/noise_seed.py` prints the seed of each visual noise in a profile and `null` for the others. Make it
print the seed of each effect that draws one, drifting as well, by watching both constructors, and keep its
output for profiles without drifting exactly as now. Its first lines say what it prints.

## Measure

- Milliseconds for one 1920 by 1080 frame in the page through each: magnification at `zoom` 0.3, drifting at
  `amount` 0.03 with `smear` 0, and drifting at `amount` 0.03 with `smear` 0.03 (median of five after two warm-ups,
  timed to the end of `readPixels`, as WB-03). Name the browser and say that it drew in software.
- How many reads a stroke takes at that `smear` at 1920 by 1080, and at the largest `smear`, 0.08.

## Done when

`npm test` passes here and in CI's `browser` job, and `uv run pytest` still passes. Each new test is checked by
breaking the code it covers, in two different ways where the effect has more than one parameter, and the report
lists each break and what caught it. The bound is WB-03's: at most 2 levels in any channel of any pixel and
under 0.5 on average.

- **Same as the reference** on `chart` and `scene`, through `tests/profiles/magnification.json` and
  `tests/profiles/drifting.json`, at intensity 0.25, 0.5 and 1, with the Python's seed given for drifting. At 1
  the page's picture differs from the input by more than 2 levels.
- **Every parameter:** through profiles written at test time, `zoom` 0.05 and 0.5; drifting with `smear` 0 and
  `amount` 0.08; `smear` 0.08 with `amount` 0; `size` 0.03 and 0.5; `reach` 0.05, 0.5, 0.75 and 1. Each also
  differs from the same profile with that parameter at its default.
- **Time:** drifting with `speed` 0.5 at `seconds` 0, 0.5, 1 and 3 (for the larger eddies a whole step, a
  quarter, a half, and a step and a half), against the Python's frames 0, 1, 2 and 6 of a folder of seven copies
  of `scene` rendered with `--fps 2` (as `referenceClip` in `web/tests/effecttools.mjs` does). The frames differ from
  one another. `speed` 0 holds the eddies still across seconds.
- **The count of reads:** a test that sets `smear` so that `2 * longest` lies between two whole numbers and is
  not within 0.01 of either, reads the page's count back, and holds it to the Python's (a small Python helper
  prints `longest` and the count for that frame and seed).
- **The lattice:** the five slopes pinned in `tests/test_lattice.py` come out of the page's own shader text, as
  `web/tests/noise.test.mjs` does for the hashes. Read them from that file.
- **Seeds:** the default seed is the same on every run; two seeds give different flows; a seed in the second
  place reaches the second effect.
- **Edges and shapes:** both effects on pictures 53 by 41 and 41 by 53, and on 1 by 9, 9 by 1 and 1 by 1. A flat
  frame through magnification is the frame, to the last bit, on the page too.
- **The rest:** `noise.test.mjs` passes unchanged, and no console errors in any test.
- For the orchestrator's look, save under `docs/reports/WB-05/` the page's render of `scene` through each test
  profile at intensity 1 beside the Python's, labelled, and for drifting a strip of the frames at 0, 0.5, 1 and 3
  seconds, page above Python. They show only the synthetic pictures. Say what each shows and not whether it
  is plausible.

Flashing: neither effect is marked as able to flash. Say in the report whether the drifting strip gets brighter
and darker in turn at a place; if it does, stop and report.

## Report

`docs/reports/WB-05.md`, on the order's branch. A table of each check with its command and last lines of output,
the largest and the mean difference from the reference for each effect, picture and intensity, the breaks and
what caught them, the measurements, the CI run's result and head commit for both jobs, and the pictures by path.
Verified and not verified are kept apart.
