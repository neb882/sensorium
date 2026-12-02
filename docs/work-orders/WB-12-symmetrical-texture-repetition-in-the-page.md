# WB-12: symmetrical texture repetition in the page

> **Status 2026-12-02:** written, read by `sn-reader` and mended. WB-07 and WB-11 are merged into `lane-page`.

**Branch:** `wb-12-symmetry-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download. If the budget runs out, stop after a step that passes and report.

## Decides

Whether the page can draw `symmetrical-texture-repetition` (FX-14, `docs/reports/FX-14.md`), the first effect of
the psychedelic profiles that the page lacks. With it and stepped copies (WB-11) the page draws all fourteen.

## Files

May touch: a new `web/effects/symmetrical-texture-repetition.js`, `web/effects/index.js`; new shader helpers in
`web/lib/` (new files only; `stepped-copies` keeps its place weight inside its own module, so write it again in a new
`web/lib/` file of this order's, from the Python's `place_weight`); `web/tests/noise_seed.py` (add the class to `DRAWING`), and `web/tests/pyhelper.py` (add the class to
`_patchable`, so the check that no class is left patched covers it); new test
files and helpers in `web/tests/`; `web/tests/ui.test.mjs` (only the list of effects with modules); `web/README.md`
(the effects paragraph and table); `CLAUDE.md` (the count under "Start here", "thirteen of the fourteen", which becomes all fourteen, and the tests' table);
`README.md` (only the sentence that counts the effects the page draws); `web/README.md`'s count likewise; `docs/reports/WB-12.md` and `docs/reports/WB-12/`.

May not touch: `web/lib/render.js`, `web/lib/api.js`, `web/lib/profile.js`, `web/lib/gpu.js`, `web/app.js`, any
other effect module, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`,
`docs/PROGRESS.json`.

## Do

`symmetrical-texture-repetition`, built to <https://effectindex.com/effects/symmetrical-texture-repetition> and to
`docs/REFERENCES.md`, videos 6 and 7. In this project's words: rough textures in the picture are mirrored into
rosettes, one round each centre of a loose grid of cells. The reference is
`sensorium/effects/symmetrical_texture_repetition.py`, with `sensorium/lattice.py` and
`sensorium/effects/stepped_copies.py` (`place_weight`): read them whole, and `tests/test_symmetrical_texture_repetition.py`,
and do what they do, number for number. Each constant (`S`, `SEAM`, `FINE`, `COARSE`, `GATE_LOW`, `GATE_WIDTH`,
`LUMINANCE_FLOOR`) is copied once with a comment naming the Python one.

1. **The cells.** `centres`: the nine candidates with `j` within 1 of `round(v / S)` and `i` within 1 of
   `round(u - 0.5 * (j mod 2))`, where `round(x)` is `floor(x + 0.5)` and `j mod 2` is Python's, never negative (GLSL's `%` on a negative number is undefined: `j & 1` gives 0 or 1 for
   negative `j` as well). Each centre is moved by `scatter * H(i, j, 1)` and
   `scatter * H(i, j, 2)`, where `H` is `lattice.height` at step 0 with the cell's name cut to 32 bits; the page has
   the hash in `web/lib/hash-glsl.js` and the height in `web/lib/lattice-glsl.js`. The nearest and the second nearest
   distance are kept as the Python keeps them, the first found winning a tie.
2. **A cell's weight.** `cell_on` (`H(i, j, 3) + 0.5 < share`), `cell_turn` (`spin * (H(i, j, 4) + 0.5) * 2 * pi`),
   `cell_weight` (0 where `d2 - d1` is under 1e-6, else `on * smoothstep((d2 - d1) / SEAM)`), and `fold` (the angle from `turn` modulo the wedge `2 * pi / n`, mirrored into its first half), `n` being
   `floor(folds + 0.5)`. Where the point is the cell's centre itself (`du` and `dv` both 0, which happens with
   `scatter` 0 at the centre pixel of a frame of odd width and height) the folded point is the centre: do not call
   `atan` there, since `atan(0, 0)` is undefined in GLSL and 0 in the Python.
3. **The texture gate**, when `texture` is above 0: the relative luminance in linear light, `g = log(L + 0.02)`, then
   `T = box(abs(g - box(g, kf)), kc)` with `kf = max(1, round(0.004 * height))` and `kc = max(1, round(0.03 *
   height))`, `round` being Python's (halves to even: `roundHalfEven` in `web/effects/visual-noise.js`), and `box` the mean over a square of `2k + 1` pixels a side with the edge repeated (each read's coordinate held
   inside the picture, since `texelFetch` outside it is undefined). That is four passes into 32-bit float textures:
   `box(g, kf)` across and down, then `abs(g - box)` boxed by `kc` across and down; `g` can be worked out inside the
   first. The gate is `smoothstep((T - 0.03) / 0.07)`.
4. **Outward:** the weight times `1 - outward * place_weight(h, w, 1)`, when `outward` is above 0.
5. **The read:** where `solidity * weight` is above 0, the picture in linear light at the folded point, with the
   mirrored edge, mixed in by that amount; elsewhere the input's own texel.
6. **The seed:** the effect draws one (`self.seed`), as visual noise and drifting do. The module takes it from
   `create`'s `seed`, and the seed helper prints it for the tests.

## Measure

Milliseconds for one 1920 by 1080 frame through `tests/profiles/symmetry.json` at 1, with `texture` 1 and with
`texture` 0 (median of five after two warm-ups, timed to the end of `readPixels`). Name the browser and say it drew in
software.

## Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking
the code it covers, two ways for each parameter, and the report lists each break and what caught it. The bound is
WB-03's: at most 2 levels in any channel of any pixel, under 0.5 on average, with the Python's seed given.

- **Same as the reference** on `chart` and `scene` through `tests/profiles/symmetry.json` at intensity 0.25, 0.5 and
  1; at 1 the page's picture differs from the input by more than 2 levels on `scene`. Say what it does on `chart`
  (the gate may leave its plain areas alone).
- **Every parameter**, through profiles written at test time: `cell` 0.04 and 0.6; `folds` 2, 2.5 (three), 7 and 16;
  `share` 0, 0.3 and 1; `scatter` 0 and 0.4; `spin` 0 and 0.5; `texture` 0 and 0.5; `outward` 0.5 and 1.
- **The gate:** on a picture that is half flat grey and half noise, with `solidity` 0.9, `share` 1 and `texture` 1,
  the flat half is the input bit for bit except its last `kf + kc` columns beside the noise (the larger box reaches
  across: the Python's own test leaves them out the same way), and the noisy half changes.
- **The cells' arithmetic:** a test helper prints, for a block of points within 25 cell distances of the middle that
  includes negative `u` and `v`, odd and even negative `j`, and points on a line between two cells, the Python's
  nearest centre, its name, `d1`, `d2` and the cell's weight; the page's own shader text, run on the same points,
  gives the same names and on/off where `d2 - d1` is above 1e-4, and everywhere `d1`, `d2` within 1e-5 and the
  weight within 1e-4. (On a line between two cells 32-bit and 64-bit arithmetic may pick different cells, and the
  weight there is about 0 either way.)
- **The centre pixel:** a frame of 53 by 41 and one of 1 by 1, with `scatter` 0, give no NaN and hold the bound.
- **Shapes:** 53 by 41, 41 by 53, 1 by 9, 9 by 1 and 1 by 1; and 1920 by 1080 for the box blurs' edges.
- **Seeds:** the default seed is the same on every run, two seeds give different cells, and the effect in the second
  place of a profile gets its seed (with a first effect that is off, so that the second reads the 8-bit picture, and
  the seed given for the first place `null`).
- **The list** of effects with modules gains it; **no console errors.**
- For the orchestrator's look, under `docs/reports/WB-12/`: the page's render of `scene` through `symmetry.json` at 1
  beside the Python's, labelled, and the same at `texture` 0, and with `folds` 3 and `cell` 0.3. They show only the
  synthetic scene. Say what each shows and not whether it is plausible.

Flashing: nothing in the effect depends on time. Say so, and that no clip was made.

## Report

`docs/reports/WB-12.md`, on the order's branch, in the builder's fixed form with the full tables.
