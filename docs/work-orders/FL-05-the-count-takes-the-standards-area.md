# FL-05: the flash count takes the standard's area

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fl-04-area`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).

**Why.** The owner said on 2026-12-03 that the page's flash guard trips far too easily. It acts when any one block of
the 18 by 32 grid flashes twice in a second (`web/lib/guard.js`, `ACT_BLOCK`), and `sensorium render` refuses a clip when
one block flashes more than 3 times (`sensorium/cli.py`). One block is 1/576 of the frame. The established rule (WCAG
2.2, success criterion 2.3.1 and its definition of the general flash threshold) counts a flash only where the flashing
area is at least a quarter of any 10-degree part of the field of view. WCAG gives 341 by 256 pixels of a 1024 by 768
screen seen at a typical distance. By visual angle, a quarter of a 10-degree field on a frame that fills a 24-inch
screen at 60 cm is about 10 blocks of the 576, and on a 27-inch screen about 7.9, so 9. (The first round of this order
took the 341 by 256 pixels as a third of the frame each way, 16 blocks, which they are not: changed 2026-12-03.) A grain, a marching pattern's edge or a small blink makes one block swing
without any of that area flashing.

## Do

1. **Windows, in `sensorium/flash.py`.** A window is 6 rows by 6 columns of blocks, at every position on the grid, one
   block apart: 13 by 27 windows. Over a second, a window's flashes are the flashes of its 9th most-flashing block (a
   quarter of its 36 blocks). In words: at least a
   quarter of the window flashes that often. The blocks need not flash together, which counts on the side of too much.
   - `FlashCount` gains `worst_area` and `worst_area_at`: the most flashes any window makes in one second, and when.
   - `worst_block` and the share of blocks stay in the figures and in what the commands print. They decide nothing.
   - `over` becomes: `worst_area` is more than `LIMIT`. The share rule (a quarter of all the blocks, `over_area`) stays.
2. **The command line.** `render` refuses a clip (status 3, `NAME.flashing`) when the effects raised the worst window
   over the limit and above the input's worst window, or raised the share as now. `sensorium flash` ends with status 1
   when the worst window is over the limit or the share rule breaks. Its printout gives the worst window first.
3. **The page, held to the Python.** `web/lib/flash.js` counts windows the same way, in the window of the last second
   and over a whole clip, with figures equal to the Python's for the same frames. `web/lib/guard.js` acts when the
   output's worst window over the last second is at `ACT_FLASHES` or more (`ACT_FLASHES = 2`, replacing `ACT_BLOCK`;
   still one under the Python's 3) and above the input's own worst window over the same second, the command line's
   comparison (changed 2026-12-03: the block-by-block "added" figures counted a video that flashes by itself, drawn a
   frame late, as added). It lets go when the output's worst window stays under `CALM_BELOW` or at the input's. The video's own flashing (`ACT_AT`, `ACT_AREA`) is as now. Save
   video (WB-27) counts with the command line's rule, so it follows.
4. **The page tests' made-up flashing effect** is made to cover at least one whole window wherever a test needs the
   guard to act. Keep each test's point.
5. **When a page test times out** in `web/tests/guard-page.test.mjs` (its `waitFor`), print the trace's last ten
   entries and the video's `currentTime`, `paused` and `readyState` before the error. [On 2026-12-03 CI's run on
   4db312f stalled 15 s in "a video that flashes by itself through the flashing effect", a test that takes about 1 s,
   and said nothing about why.]
6. **Documents.** Every sentence that states the rule's figures: `CLAUDE.md` (the hard rule "No render reaches a
   person..." and the `sensorium flash` line under Commands; change only those words), `web/README.md` ("The flash
   guard" and the count's section), `README.md` if it states them, `docs/TESTS.md` rows. Say that the area follows
   WCAG 2.2's definition, link it, and say that the count has still not been checked against an established flash
   tester. Copy no text from WCAG.

## Checks (few)

- Python and page, the same frames: one block flashing 5 times a second: nothing over, the page does not act, `render`
  writes the clip. 9 blocks inside one window at 5 a second: over; the page acts; `render` refuses. 8 blocks inside one
  window: not over. 9 blocks spread so that no window holds 9 of them: not over. A video that flashes by itself, the
  output a frame late: the page does not act. An effect that flashes over a still input: the page acts.
- Break it twice, with `PYTHONDONTWRITEBYTECODE=1`: take the 1st block instead of the 9th (the single-block test must
  fail), and take the 36th (the 9-block test must fail). In the page too.
- The pan (`out/lack/pan.mp4`) through each profile `web/profiles/index.json` lists at intensity 1: the worst window and
  the worst block, before and after, in the report.
- No hash in `tests/golden/` moves (the count moves no pixel).
- The quick tests, the flash tests and the guard's page tests pass before a commit; CI runs the rest.

## Report

`docs/reports/FL-05.md`, short: the rule in one paragraph, the table for the pan, what broke what, and anything the
standard asks that the count still does not do (saturated red, and the size of the screen the frame is shown on).
