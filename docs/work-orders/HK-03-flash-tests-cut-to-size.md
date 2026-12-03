# HK-03: the flash tests cut to size

> **Status 2026-12-03:** written by the main session after the owner's decision of that evening (`docs/PROGRESS.json`,
> `decisions_in_force`, and `CLAUDE.md`, "Flicker and strobe effects"). For a builder (Sonnet). Mechanical: no pixel of
> any render changes, and no hash in `tests/golden/` may move.

**Branch:** `hk-03`, from `ccr-3336c323-o8d9o0`.

**Why.** The owner asked whether the flash-limit testing could go: it takes a lot of time and is probably stricter than
it needs to be. They chose to keep the guards and cut the tests. The guards that stay are:

- the page's flash guard, which softens what nears the limit, with its tick box (WB-09, WB-10, WB-26);
- the command line's count of every clip `sensorium render` writes (status 3, `NAME.flashing`);
- Save video's count (WB-27);
- the limit itself.

The main session has already removed the page's three per-draft flash tests (`web/tests/drafttools.mjs`). They took 29 of
the browser tests' 49 summed minutes.

What is left is in the Python suite. Measured with `uv run pytest --durations=25` on the shared machine on
2026-12-03, about 20 of the 25 slowest tests are flash tests:

| Test | Time |
|---|---|
| `test_tracer_copies.py::test_separate_copies_do_not_make_a_clip_flash[pan-6-60.0]` | 64.6 s |
| `test_texture_liquidation.py::test_the_top_of_the_ranges_does_not_make_a_pan_flash` | 54.1 s |
| `test_visual_noise.py::test_at_the_top_of_its_ranges_no_block_of_a_flat_grey_flashes_...` | 33.2 s, 24.9 s, 24.8 s, 10.0 s |
| `test_recursion.py::test_the_tunnel_at_the_top_of_its_ranges_adds_no_flashing` | 30.0 s, 24.3 s |
| `test_stepped_copies.py`, two wave tests | 22.1 s, 18.8 s |
| `test_mist_and_patches.py::test_static_in_patches_flashes_no_more_than_the_grain_...` | 22.1 s, 19.8 s |
| `test_scenery_slicing.py`, `test_jolts.py`, `test_dark_edge.py`, `test_visual_disconnection.py` | 10 to 20 s each |

`grep -lE "def test_[a-z_]*(flash|flicker)" tests/*.py` finds about 25 files.

## Do

1. **Tests of the guards stay whole.** Keep these tests, and make them faster only where that is free:
   - those of the counter itself (`tests/test_flash.py`);
   - those of the command line's guard (`tests/test_cli.py`: status 3, `NAME.flashing`, `--allow-flicker`, a folder of
     frames written only to an empty folder);
   - those of `render`'s counting (`tests/test_render.py`), and `tests/test_sheet.py`'s figures.

   They test what stands between a viewer and a render.
2. **Each effect keeps at most one flash test.** It is one clip of at most 2 seconds at 24 frames a second, and at most
   160 by 90 pixels. The flash grid is 18 by 32 blocks whatever the size, so a block is still 5 pixels. The clip is the
   pan or a flat grey, whichever the test used, with the effect at the top of its ranges. Delete the cases that repeat it:
   - other sizes or orientations, and other seeds;
   - other rates, and other profile values.

   Where a test asserts a figure measured on a longer clip, assert the limit (under 3 a second, or the test's own bound)
   rather than the old figure.
3. **Delete a flash test outright** where the effect cannot change a pixel from frame to frame on a still or a pan, or
   where another test of the same file already covers the same parameter at its top.
4. **The page's flash tests.** Do the same in `web/tests/`:
   - `geometry.test.mjs` (FX-36): keep the unit test of `speeds()` whole, and keep one family's crossing count over a
     short clip;
   - the prototype rig's "under the flash limit at 1" (`prototypetools.mjs`): one short clip;
   - the guard's own tests (`guard*.test.mjs` and the flash counter's): keep them whole, as in item 1.

   The `rate-count` job (`rate-count-rise`, `rate-count-across`) counts clips a rater will see. It runs beside the
   other jobs, so it adds no wall time: leave it.
5. **No hash moves.** `tests/golden/` and the rating sets are untouched. Run `tests/test_golden.py` to show it.
6. **Documents.**
   - `docs/TESTS.md`: each row whose test changed says what it holds now.
   - `docs/EFFECTS.md`: where a section quotes a flash figure from a test that is gone, say the figure was measured on
     2026-12-03 or before and is no longer tested.

## Checks

- `uv run pytest --durations=25` before and after, on the same machine, side by side in the report. Also the whole
  suite's time, from `uv run pytest` before and after.
- No flash test left is over 5 seconds on the shared machine, except the guards' own tests in item 1.
- `npm test` before and after, its time and its pass count.
- The quick tests and every touched file pass. The whole suite passes on CI.

Report in `docs/reports/HK-03.md`: what was kept, what was cut and why, and the times.
