# FX-70: patterns that show at night

> **Status 2026-12-08:** written by the main session.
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
  moss photograph at 0.04 of its linear light: its lightness is 0.34 of the lit moss's, under the cut almost
  everywhere.
- **`texture-liquidation` becomes a plain blur at night.** It weights eight sectors by their spread in linear light,
  each spread raised to at least `FLAT` = 1/255 (`sensorium/effects/texture_liquidation.py:53` and `:115`;
  `web/effects/texture-liquidation.js:17` and `:95`). In a dark scene every sector's spread is under `FLAT`, every
  weight is 1, and the result is the mean of the eight sector means: a disc blur, with no edges kept.

The camera (WB-33) makes this matter more: a visitor's own room in the evening is a dark scene.

## What to build

1. **One measure of how dark a frame is.** A function in the Python and in the page gives a frame's mean lightness:
   the mean over every pixel of the cube root of its luminance in linear light (the `a` channel that the patterning's
   first pass already writes). Put it where both effects can use it (a new `sensorium/adapt.py` and `web/lib/adapt.js`,
   or beside an existing helper; say where). On the page it is a reduction on the graphics card (passes that average
   blocks down to one value, or what the page already has); it need not equal the Python's to the last bit, but it
   must be within 0.002 of it on the five scenes. It reads the frame only. It keeps nothing from one frame to the next.
2. **A gain from it.** `gain = 1 + adapt * (clamp(KEY / mean, 1, MAX_GAIN) - 1)`, where `adapt` is the new parameter
   below, `KEY` is the mean lightness of a lit scene and `MAX_GAIN` a bound. As a start (guessed): `KEY` the smaller of
   the `moss` and `forest` scenes' means at 640 by 360 (measure them and write the figure in), so that both lit scenes
   get a gain of 1, and `MAX_GAIN` 4. A gain is never under 1: a lit frame is never made to look darker to the effect.
3. **`environmental-patterning` gains `adapt`** (0 to 1, default 0). The lightness the effect reads is multiplied by
   the gain at its first pass, before every blur, so that the phase (the ridges' spacing), the dark cut, the slope's
   cut, the fine texture's cut and the ceiling all see the adapted lightness, and a dark scene gets ridges as dense
   as a lit one. The light the ridges change (`linear`, the picture itself) is not multiplied: the picture stays as
   dark as it was, with ridges in it.
4. **`texture-liquidation` gains `adapt`** (0 to 1, default 0). The floor of a sector's spread becomes
   `FLAT / gain^3` (the gain is in lightness, and light goes as its cube), so that a dark scene's sectors are told
   apart as a lit scene's are. Nothing else changes.
5. **Default 0 keeps today's pixels.** With `adapt` 0 both effects draw exactly as today, on the page and in the
   Python: no hash in `tests/golden/` moves. Where the gain is 1 the mean need not be worked out.
6. **The drafts.** `adapt` 1 (`[[0, 1]]`) in `web/profiles/psilocybin-draft.json` for both effects, and in
   `web/profiles/lsd-draft.json` for `environmental-patterning`, each with a dated line in its `source` (FX-70,
   guessed). The DMT draft is unchanged. No other figure of any draft changes in this order.
7. `uv run sensorium effects --json --output web/effects.json` again, and `docs/EFFECTS.md`'s lines for the two
   effects say what `adapt` does.

Every figure you choose is guessed; say so in the report.

## Checks

The scenes are `tools/scenes.py`'s five (`moss`, `forest`, `dusk`, `night`, `room`) at 640 by 360. "Change" below is
measured in linear light, per pixel, as `|out - in| / max(in, 0.002)` averaged over the pixels whose input is at or
above sRGB level 5 in each channel's mean, with the one effect alone at the draft's own figures at intensity 1 and the
gain the version 0 gives.

1. **Sheet** (the main check), `docs/reports/FX-70/scenes.jpg`, under 400,000 bytes: the psilocybin and LSD drafts at
   1 over the five scenes, before (from a worktree at this branch's first commit) and after, drawn by the page
   (`tools/scenes.py` and `node tools/fx48_look.mjs`). A crop at about three times the size of the night scene, before
   and after, for each draft. A line beside each row says what it shows. Write the five scenes' means and gains into
   the report.
2. **Ridges at night** (fails today): the patterning's change on `night`, with `adapt` 1, is at least half its change
   on `moss`. Write both figures, and today's.
3. **Edges kept at night** (fails today): for `texture-liquidation` alone at the psilocybin draft's figures, let
   "kept" be the mean gradient magnitude of the output's lightness over the input's. On `night` with `adapt` 1, kept
   is within 15 percent of kept on `moss`. Write both, and today's night figure.
4. **Lit scenes unchanged:** on `moss` and `forest` each effect with `adapt` 1 gives the same pixels as with `adapt` 0
   (their gain is 1).
5. **Page and Python agree** on `night` and `dusk` with `adapt` 1, for each effect, within the tolerance the existing
   page-against-Python tests of the effect use (`web/tests/patterning.test.mjs`, `web/tests/texture-liquidation.test.mjs`).
6. **Default 0 is today:** `uv run pytest -n 0 tests/test_golden.py` passes with no hash written again, and the
   existing tests of both effects pass unchanged.
7. **Intensity 0 and repeatability:** the two drafts at intensity 0 give the input on `night`; two runs of the same
   frame give the same pixels, on the page and in the Python.
8. **Break checks** (run with `PYTHONDONTWRITEBYTECODE=1`, each taken back after): (a) the page's gain held at 1:
   check 2 fails; (b) the floor left at `FLAT` in the page: check 3 fails; (c) the gain allowed under 1: check 4 fails.
   Paste each failing line.
9. The whole Python suite passes (this order changes drafts and Python), and the browser tests of the files you
   touched. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again.
   A test file you add goes into `docs/TESTS.md`, one row.

## Bounds

- Touch the two effects in both languages, the new helper, their tests, the two drafts, `web/effects.json`,
  `docs/EFFECTS.md`, `docs/TESTS.md` and the report. Nothing else.
- No smoothing over time, no state kept between frames. If the ridges crawl as a pan passes a lit window in the dim
  room clip (`dimmed(room(), 0.2)` with the pan, as FX-67 and FX-69 made it), say so in the report with a frame pair;
  do not mend it here.
- No colour is changed: no tint, no hue.
