# FX-70: patterns that show at night

> **Status 2026-12-08:** written by the main session; read by a reader (four faults and nine smaller points, written in, with figures it measured in the Python over the five scenes); a builder started on `fx-70` at 17:46; built (dc5c6e5, CI run 48126093333 passed, `docs/reports/FX-70.md`), its sheets looked at, and merged into the session branch at 18:52.
> **2026-12-08:** for a builder, in the Python and the page. Python tests, page tests, one round and a look. A report
> file with its sheet: `docs/reports/FX-70.md`.

**Branch:** `fx-70`, from the commit this order is on.

## Why

The psilocybin and LSD drafts show little over a dark scene. Reply 045 part B (a proposal, not evidence) named the
causes, and the main session took the part that figures can reach on 2026-12-06 (`docs/LOG.md`, 22:30 UTC). It left
two causes that no figure reaches, "both wait for an order":

- **`environmental-patterning` draws nothing at night.** Its ridges are cut where the lightness (the cube root of
  luminance) is under `DARK_FROM` 0.25, and come in fully only at `DARK_FULL` 0.5
  (`sensorium/effects/environmental_patterning.py:54` and `:109`; `web/effects/environmental-patterning.js:30-31` and
  `:113-114`). The cut on the slope (`SLOPE_FULL`) is in lightness too. The `night` scene of `tools/scenes.py` is the
  moss photograph at 0.04 of its linear light. Its mean lightness is 0.137, against the lit moss's 0.405. The reader
  measured that 98 percent of its pixels have a dark-cut factor under 0.05.
- **`texture-liquidation` becomes nearly a plain blur at night.** It weights eight sectors by their spread in linear
  light, each spread raised to at least `FLAT` = 1/255 (`sensorium/effects/texture_liquidation.py:53` and `:115`;
  `web/effects/texture-liquidation.js:16` and `:95`). Where every sector's spread is under `FLAT`, every weight is 1,
  and the result is the mean of the eight sector means, a disc blur. On `night` that is 67 percent of the pixels.

The camera (WB-33) makes this matter more: a visitor's own room in the evening is a dark scene.

### What the reader measured (Python, 640 by 360, the psilocybin draft's figures at 1)

| Scene | Mean lightness | Gain with `KEY` 0.40 | Patterning's change | Liquidation's "kept" |
|---|---|---|---|---|
| moss | 0.4047 | 1 | 0.132 | 0.668 |
| forest | 0.4860 | 1 | | 0.669 |
| dusk | 0.2582 | 1.549 | 0.015 today, 0.040 adapted | 0.582 today, 0.660 adapted |
| night | 0.1367 | 2.925 | 0.0006 today, 0.155 adapted | 0.492 today, 0.634 adapted |
| room | 0.5936 | 1 | | 0.709 |

These figures come from the reader's scratch prototype. Measure your own figures and write them in the report.

## What to build

1. **One measure of how dark a frame is.** A function in the Python and in the page gives a frame's mean lightness:
   the mean over every pixel of the cube root of its luminance in linear light (the `a` channel the patterning's first
   pass already writes). Put it where both effects can use it, for example a new `sensorium/adapt.py` and
   `web/lib/adapt.js`, and say where you put it.
   - **On the page** it is worked out on the graphics card from the effect's own input, before the lightness pass. Use
     a reduction down to a 1 by 1 float texture with `gpu.acquire` and `gpu.pass`, which both shaders `texelFetch`.
     There is no read-back to the processor (no `readFloats`): an effect's `apply` is synchronous, and a read-back
     stalls the page for 10 to 12 ms, as `follow.js` records.
   - **Equal weights.** Every pixel counts once. A plain box mean is wrong where the frame is not a whole number of
     boxes. Carry sums and a count, or average along rows and then along columns as `web/lib/blocks-glsl.js` does.
   - **Within 0.0001 of the Python's mean.** Float32 passes reach about 1e-6. The bound is tight because the ridges'
     phase is `bands * gain * near`: the reader moved the mean by 0.002 and the night picture moved by up to 11 levels,
     by 0.0005 and it moved by 3 levels, by 0.0001 and it moved by 0.6 levels.
   - It reads the frame only, and it keeps nothing from one frame to the next.
   - **Not worked out where `adapt` is 0**, on the page or in the Python.
2. **A gain from it.**

   ```
   gain = 1 + adapt * (clamp(KEY / max(mean, KEY / MAX_GAIN), 1, MAX_GAIN) - 1)
   ```

   - `KEY` is 0.40, under both lit scenes' means (moss 0.4047, forest 0.486), so that both get a gain of exactly 1.
     `MAX_GAIN` is 4. Both are guessed.
   - The gain is never under 1: a lit frame is never made to look darker to the effect.
   - The `max` keeps a black frame (a fade-in, a covered camera) from dividing by 0: such a frame gets `MAX_GAIN`, and
     its picture stays black and finite.
3. **`environmental-patterning` gains `adapt`** (0 to 1, default 0).
   - The lightness the effect reads is multiplied by the gain at its first pass, before every blur. The phase (the
     ridges' spacing), the dark cut, the slope's cut, the fine texture's cut and the ceiling then all see the adapted
     lightness, and a dark scene gets ridges as dense as a lit one.
   - The light that the ridges and the tint change (`linear`, `luminance`) is not multiplied. The picture stays as dark
     as it was, with ridges in it, and no colour moves.
4. **`texture-liquidation` gains `adapt`** (0 to 1, default 0). The floor of a sector's spread becomes
   `FLAT / gain^3`. The gain is in lightness, and light goes as its cube: night is moss at 0.04 of its light, and
   1/2.925^3 is 0.040. A dark scene's sectors are then told apart as a lit scene's are. Nothing else changes.
5. **Default 0 keeps today's pixels.**
   - With `adapt` 0, both effects draw exactly as today, on the page and in the Python, and no hash in `tests/golden/`
     moves.
   - The Python reads the parameter as `values.get("adapt", 0.0)`, as `colour_shifting.py:206` reads `march_share`, so
     that the existing tests' value dictionaries, which have no `adapt`, still work.
6. **The drafts.**
   - `adapt` 1 (`[[0, 1]]`) in `web/profiles/psilocybin-draft.json` for both effects, and in
     `web/profiles/lsd-draft.json` for `environmental-patterning`.
   - Each gets a dated line in its `source` (FX-70, guessed).
   - The DMT draft is unchanged. No other figure of any draft changes in this order.
7. **The lists.**
   - Write `uv run sensorium effects --json --output web/effects.json` again.
   - `docs/EFFECTS.md`'s lines for the two effects say what `adapt` does.
   - `web/README.md`'s lines on the two effects' passes say that a mean pass comes first when `adapt` is above 0.

Every figure you choose is guessed; say so in the report.

## Checks

The scenes are `tools/scenes.py`'s five (`moss`, `forest`, `dusk`, `night`, `room`) at 640 by 360.

- **Making them in a test.** `scenes.py`'s `main()` resolves its folder against the repository, and `tools/` is not
  a package. So a test makes them by importing `scenes()` from the file by its path (`importlib.util`), or rebuilds
  `night` and `dusk` from `docs/images/` as `scenes.py` does. Say which.
- **"Change"** (check 2): per pixel, the mean over the three channels of `|out - in| / max(in, 0.002)` in linear
  light. It is averaged over the pixels where the mean of the input's three 8-bit sRGB levels is 5 or more, with the
  one effect alone, at a draft's own figures at intensity 1 and `speed` 0.
- **"Kept"** (check 3): the mean over all pixels of `hypot` of `np.gradient` of the output's lightness, over the same
  of the input's. It is taken for `texture-liquidation` alone at the psilocybin draft's figures at intensity 1
  (`amount` 0.75, `radius` 0.01, `sharpness` at its default 8).

Each of checks 2, 3 and 4 is held twice: in the Python tests (`tests/test_environmental_patterning.py`,
`tests/test_texture_liquidation.py`) and in the page tests (`web/tests/patterning.test.mjs`,
`web/tests/texture-liquidation.test.mjs`, drawn by `pagetools.mjs`'s `pageRender`).

1. **Sheet** (the main check), `docs/reports/FX-70/scenes.jpg`, under 400,000 bytes.
   - **What it holds:** the psilocybin and LSD drafts at 1 over the five scenes, before and after, drawn by the page.
     That is four rows of five, at 320 wide, JPEG quality 0.7. A line beside each row says what it shows.
   - **Before and after:** the "before" comes from a worktree at this branch's first commit (run `npm ci` there, or
     link its `node_modules`). Run `tools/scenes.py`, cut its `jobs.json` down by hand to the two drafts, and draw
     with `node tools/fx48_look.mjs` in each worktree. Join and label the pictures with a scratch Pillow script outside
     the repository; `tools/` is not changed.
   - **Crops,** in a second file `docs/reports/FX-70/night.jpg`, under 400,000 bytes: the `night` scene drawn on its
     own at 1920 wide by each draft, before and after. For each, a crop of 480 by 270 of the drawn picture, at the
     same place, where ridges and smoothing show.
   - **The report** gives the five scenes' means and gains. These are of the scenes themselves. In a draft the effects
     see the picture after the effects before them (tracers, liquidation), so their gain differs a little: say so.
2. **Ridges at night** (fails today): the patterning's change on `night` with `adapt` 1 is at least 0.8 of its change
   on `moss`, at the psilocybin draft's figures and at the LSD draft's. The reader's figures: 1.17 and 1.21 adapted,
   0.005 today. Write yours, and today's.
3. **Edges kept at night** (fails today): kept on `night` with `adapt` 1 is within 15 percent of kept on `moss`. The
   reader's figures: 4.9 percent under adapted, 26 percent under today. Write yours, and today's.
4. **Lit scenes unchanged:**
   - On `moss` and `forest`, each effect with `adapt` 1 gives the same pixels as with `adapt` 0, because their gain is
     exactly 1.
   - Forest is the side that catches a gain let fall under 1 (its unclamped `KEY / mean` is 0.82). Moss is the side
     that catches a `KEY` above its mean.
5. **Page and Python agree** on `night` and `dusk` with `adapt` 1, for each effect. The tolerance is the one the
   existing page-against-Python tests of the effect use: at most 2 levels and under 0.5 on average.
6. **Default 0 is today:**
   - `uv run pytest -n 0 tests/test_golden.py` passes with no hash written again.
   - The existing tests of both effects pass unchanged.
   - A black frame with `adapt` 1 gives the black frame back, with no NaN, on the page and in the Python.
7. **Intensity 0 and repeatability:**
   - The two drafts at intensity 0 give the input on `night`.
   - Two runs of the same frame give the same pixels, on the page and in the Python.
8. **Break checks.** Run them with `PYTHONDONTWRITEBYTECODE=1` and take each back after. Paste each failing line.
   - (a) The gain held at 1: check 2 fails, in the Python and on the page, each broken in its own language.
   - (b) The floor left at `FLAT`: check 3 fails, in each language.
   - (c) The gain allowed under 1 (the clamp's lower bound taken out): check 4 fails on `forest`, in each language.
   - (d) The page's mean off by 0.002: check 5 fails.
9. **The test suites and CI.**
   - The whole Python suite passes, because this order changes drafts and Python. So do the browser tests of the
     files you touched.
   - Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.
   - `docs/TESTS.md` gets one row for each test file you add, and the rows of the four test files above say what they
     now hold.

## Bounds

- **Files you may touch:**
  - the two effects in both languages;
  - the new helper;
  - their tests;
  - the two drafts;
  - `web/effects.json`, `docs/EFFECTS.md`, `web/README.md` (the two effects' lines) and `docs/TESTS.md`;
  - the report and its two pictures.

  Nothing else. `docs/PROGRESS.json`, `docs/LOG.md` and `docs/PLAN.md` are the main session's.
- No smoothing over time, and no state kept between frames.
  - The ridges' phase follows the frame's mean, so they slide when the mean moves: by about a tenth of a ridge for a 1
    percent change.
  - Over the dim room clip with its pan (`dimmed(room(), 0.2)`, as FX-67 and FX-69 made it), say in the report how
    far they slide as the pan passes the lit window, with a frame pair. Do not mend it here.
- No colour is changed: no tint, no hue.
