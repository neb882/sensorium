# WB-11: stepped copies in the page

> **Status 2026-12-02:** written, read by `sn-reader` and mended.

**Branch:** `wb-11-stepped-copies-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. No download.

## Decides

Whether the page can draw `stepped-copies`, the effect the ketamine profile's second version is to be built on
(`docs/PROGRESS.json`, `next`: bursts of stepped see-through copies, driven by waves cut off at zero). Today
`effects.json` lists it and the page has no module, so a profile that names it cannot be chosen in the page.

## Files

May touch: a new `web/effects/stepped-copies.js`, `web/effects/index.js`; a new shader helper in `web/lib/` if the
place weight is shared (new file only); new test files and helpers in `web/tests/`; `web/tests/ui.test.mjs` (only
the list of effects the page has modules for); `web/README.md` (the effects paragraph and table); `CLAUDE.md` (the
line under "Start here" that counts the page's effects, and the table of what the tests prove); `README.md` (only the sentence that counts the effects the page draws, "twelve of the fourteen", which becomes
thirteen, as do the counts in `web/README.md` and `CLAUDE.md`); `docs/reports/WB-11.md` and `docs/reports/WB-11/`.

May not touch: `web/lib/render.js`, `web/lib/api.js`, `web/lib/profile.js`, `web/lib/gpu.js`, `web/app.js`, any
other effect module, the existing test helpers (`web/tests/support.mjs`, `pagetools.mjs`, `effecttools.mjs`,
`*.py`: another builder is changing them), anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`,
`.github/`, `docs/PROGRESS.json`.

## Do

`stepped-copies`, built to `docs/REFERENCES.md`, "What a second model saw and heard in video 1" (it has no Effect
Index entry and is marked `index_entry = False`). In this project's words: the picture is followed by a few
see-through copies of itself, stepped one behind another along a line. The reference is
`sensorium/effects/stepped_copies.py`: read it whole, and do what it does, number for number.

- The count of copies is `floor(copies + 0.5)`, as `copy_count`.
- Copy `k`, for `k` from 1 to `n`, reads the picture, in linear light, at the point `k / n * reach * height` back
  along `angle`, with the mirrored edge (`sampleMirrored` in `web/lib/warp-glsl.js`, after the to-linear pass, as
  `double-vision` does). Copy `k` takes the weight with index `k - 1`.
- The weights are `(1 - fade) ** i` for `i` from 0 to `n - 1`, scaled to add up to 1, worked out in script. At
  `fade` 1 the first copy takes it all (`0 ** 0` is 1 in both languages).
- `gpu.pass` sets only single numbers, `vec2`, `vec3`, `int` and `bool` uniforms (`setUniform` in `web/lib/gpu.js`,
  which this order may not change); an array uniform is silently left at 0. Pass the six weights as six `float`
  uniforms (`uW0` to `uW5`, unused ones 0) and `n` as an `int`.
- The share at a pixel is `solidity`, times `place_weight` when `place` is not 0, with the place weight exactly as
  the Python writes it: `m` from the pixel's place as a part of `width - 1` and `height - 1`, an axis one pixel long
  counting as the centre, its smooth step, and the two forms for `place` above and below 0.
- `place_weight` divides by `width - 1` and `height - 1` only when they are above 0; the shader must not divide by 0
  on a frame one pixel wide or high.
- Where `place` is not 0 and the share is 0, the output is the input's own texel. Where `place` is 0 every pixel goes
  through linear light, as in the Python.
- The effect is off when `reach` or `solidity` is 0 (the Python returns early); the page's own `isOff` judges by the
  strength parameter (`reach`), so for `solidity` 0 the module itself copies the input with a one-pass `texelFetch` copy.

## Measure

Milliseconds for one 1920 by 1080 frame at `reach` 0.1, `copies` 6, `place` 0.5 (median of five after two
warm-ups, timed to the end of `readPixels`, as WB-03). Name the browser and say it drew in software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, two ways for each parameter, and the report lists each break and what caught it. The bound is
WB-03's: at most 2 levels in any channel of any pixel, under 0.5 on average.

Shapes are written width by height. `TEST_PROFILES` in `web/tests/effecttools.mjs` has no entry for this effect:
read `tests/profiles/copies.json` directly. `opener` in `web/tests/extratools.mjs` may be used as it is.

- **Same as the reference** on `chart` and `scene` through `tests/profiles/copies.json` at intensity 0.25, 0.5 and 1;
  at 1 the page's picture differs from the input by more than 2 levels.
- **Every parameter**, through profiles written at test time, each with `reach` `[[0, 0], [1, 0.1]]` so that the
  effect is on: `copies` 1, 2, 2.5, 3.49 and 6 (2.5 and 3.49 are both three copies: their renders are the same, and differ from
  2's); `angle`
  -180, 90 and 135; `solidity` 0 (the input back, bit for bit), 0.2 and 0.8; `fade` 0, 1; `place` -1, -0.4, 0.5
  and 1. Each also differs from the same profile with that parameter at its default, where it can.
- **Shapes:** 53 by 41, 41 by 53, 1 by 9, 9 by 1 and 1 by 1, with `place` 0.5 so that the one-pixel axis is held.
  `reach` is at most 0.2 of the height, so a fold at the edge needs a tall, thin frame: 3 by 53 at `angle` 0 and
  `reach` 0.2 shifts 10.6 pixels against a last column of 2, folding about two and a half times.
- **A wave:** `reach` with a wave cut off at 0 (`curve` `[[0, 0]]`, a wave of period 2 and depth `[[0, 0], [1, 0.1]]`)
  at seconds 0, 0.5, 1 and 1.5 against the Python's frames 0 to 3 at `--fps 2`: each frame holds the bound, frame 1
  (the wave's top, `reach` 0.1) differs from the input by more than 2 levels, and frames 0, 2 and 3 (`reach` 0 or cut
  off at 0) are the input within the bound. This is the shape the ketamine profile's second version will use.
- **The list:** `web/tests/ui.test.mjs`'s list of effects with modules gains `stepped-copies`, between
  `magnification` and `tracers` (the page lists them in `effects.json`'s order), and a profile naming it can be chosen.
- **No console errors.**
- For the orchestrator's look, under `docs/reports/WB-11/`: the page's render of `scene` through `copies.json` at 1
  beside the Python's, labelled, and one with `place` 1 and one with `place` -1. They show only the synthetic scene.
  Say what each shows and not whether it is plausible.

Flashing: count a longer render of the wave clip, 60 copies of `scene` at `--fps 10`, through the same profile at
intensity 1 (`uv run sensorium render` counts it and ends with status 3 if it is over the limit; give its lines),
and say whether any of the comparisons' frames get brighter and darker in turn at a place.

## Report

`docs/reports/WB-11.md`, on the order's branch, in the builder's fixed form with the full tables.
