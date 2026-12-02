# FL-01: the count of flashing moves into the package

> **Status 2026-12-02:** written, not started.

**Branch:** `fl-01-flash-count-in-the-package`, from `main`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. No download.

## Decides

Nothing about what is drawn. Until now flashing is counted by two scripts in `tools/` with no tests, and by
five copies of a helper in the tests. The hard rule that no render reaches a person uncounted rests on them,
and the page's coming live guard (`docs/work-orders/WB-08-live-flash-guard-plan.md`, on the branch
`lane-page`) has to be held to one tested definition. This order makes that definition: a module in the
package, tests, and a command. The render counting by itself as it goes, and refusing to write a clip over
the limit, is the next order (FL-02) and is not built here.

## Files

May touch: a new `sensorium/flash.py`, `sensorium/cli.py`, a new `tests/test_flash.py`, `tests/test_cli.py`,
`tools/block_luminance.py` and `tools/flash_count.py` (to delete them), `tools/README.md`, `CLAUDE.md`,
`docs/PIPELINE.md`, `.claude/agents/sn-reviewer.md`, `README.md` if it names the scripts,
`docs/reports/FL-01.md`. In the tests that hold a copy of the count (`tests/test_brightness_alteration.py`,
`tests/test_drifting.py`, `tests/test_render.py`, `tests/test_stepped_copies.py`,
`tests/test_visual_noise.py`): only the swap described in step 6, and the rewording of a comment that names
a deleted script.

May not touch: anything under `web/`, `sensorium/effects/`, `sensorium/render.py`, `sensorium/io.py`, any
profile, `tests/golden/`, `docs/PROGRESS.json`, old work orders and old reports (they keep the names the
scripts had when they were written).

## Do

All names below are in `sensorium/flash.py` unless said otherwise.

1. **Constants.** `GRID = (18, 32)` (rows, columns), `THRESHOLD = 0.1`, `DARK = 0.8`, `LIMIT = 3.0`,
   `AREA = 0.25`. The module's text says where they come from: the general-flash limit of WCAG 2.x, success
   criterion 2.3.1, with a grid of blocks standing in for its rule about area, as a first try that has not
   been checked against any established flash tester. It also says what is not counted: saturated red.
2. **`block_luminance(frame, grid=GRID)`.** `frame` is uint8, height by width by 3, sRGB (anything else
   raises `ValueError`). Each pixel's relative luminance is taken first, in linear light: the three channels
   through `sensorium.colour.srgb_to_linear` and the weights that module already holds. Then each block's
   value is the mean of luminance over the block's area. Block `(r, c)` covers rows `r * h / R` to
   `(r + 1) * h / R` and columns `c * w / C` to `(c + 1) * w / C` as real numbers, and a pixel partly inside
   counts by the part inside. Returns float64, `R` by `C`. A frame smaller than the grid is allowed.
   [The scripts let `ffmpeg` shrink the sRGB values first and took luminance after. That reads fine texture
   too dark: a chessboard of black and white pixels comes out 0.21, where the light from it is 0.5.]
   Make it quick: a table of 256 entries for each channel, already multiplied by its weight, so that a frame
   costs three look-ups and a sum. Where the frame's sides divide by the grid, a reshape and a mean do the
   rest.
3. **`swings(series, threshold=THRESHOLD, dark=DARK)`.** `series` is luminance over time along axis 0, of any
   further shape. Returns a boolean array of the same shape, True at each frame where a swing is completed.
   It is the state machine of `tools/flash_count.py`, to the letter: before the first swing it follows the
   highest and lowest value seen so far and a swing is a rise of `threshold` or more from the lowest whose
   lower end is under `dark`, or a fall of `threshold` or more from the highest whose lower end is under
   `dark`; after a rise it follows the peak and a swing is a fall of `threshold` or more from it to a value
   under `dark`; after a fall it follows the trough and a swing is a rise of `threshold` or more from it
   where the trough is under `dark`. It loops over frames only, never over blocks. An empty series gives an
   empty array.
4. **`count(luminance, fps=None, times=None)`.** `luminance` is frames by rows by columns. Exactly one of
   `fps` and `times` is given (`ValueError` otherwise). `times` is each frame's second, not decreasing; with
   `fps`, frame `i` is at `i / fps`. A window starts at every frame `i` and holds the frames `j >= i` with
   `times[j] < times[i] + 1 - 1e-9`. The flashes of a block in a window are its swings in the window divided
   by 2. It returns a frozen dataclass `FlashCount`:

   | Field | What it is |
   |---|---|
   | `frames` | how many frames were counted |
   | `worst_block` | the most flashes any one block makes in any window |
   | `worst_block_at` | the second at which that window starts |
   | `worst_share` | the largest part of the blocks, 0 to 1, that make more than `LIMIT` flashes in one window |
   | `worst_share_at` | the second at which that window starts |
   | `whole_frame` | the most flashes in any window of the mean of all blocks, counted as one series |
   | `over` | `worst_block > LIMIT`: the project's own line, stricter than the area rule |
   | `over_area` | `worst_share >= AREA` |

   No frames, or one, give zeros and False. A clip shorter than a second is one window.
5. **The command,** in `sensorium/cli.py`: `sensorium flash PATH [--fps N]`. `PATH` is a video file or a
   folder of frames, read as `render` reads them. A folder needs `--fps`; a video uses its own rate and
   `--fps` is refused for it. It prints the fields in sentences, one a line, in the style of the lines
   `tools/flash_count.py` prints, and ends with status 0, or with status 1 and a line starting `over the
   limit:` when `over` is True. A missing `ffmpeg` ends with status 2 as elsewhere. Add
   `measure(frames, fps)`, which takes an iterable of frames and returns the `FlashCount`, and have the
   command use it.
6. **The tests' copies.** Four of the five files (`test_drifting.py`, `test_render.py`,
   `test_stepped_copies.py`, `test_visual_noise.py`) hold the script's state machine and then make their own
   figure from it: the swings of the whole series, halved, and divided by the clip's seconds. That figure is
   not `count`'s worst window, so `count` does not replace it. In those four, swap only the loop: the file's
   own helper becomes `swings(series).sum() / 2` over whatever the file divided by before, and how each file
   makes its series of luminance stays as it is. `test_brightness_alteration.py` counts a flash at its second
   swing and by frames: leave it. Swap a file only if every figure it asserts stays the same, and otherwise
   leave it. No asserted figure changes in this order. The report lists each file as swapped, swapped in
   part or left, with the reason.
7. **Delete `tools/block_luminance.py` and `tools/flash_count.py`,** after step "Measure" has run them. Put
   the command in their place in `tools/README.md`, in `CLAUDE.md` (the commands, the hard rule on counting,
   a row in the table of tests) and wherever else the files named above mention them. The hard rule's words
   become: counted with `uv run sensorium flash`, and the render does not count by itself yet (not built
   yet).

## Measure

- Seconds a frame of `block_luminance` at 1920 by 1080 and at 960 by 540, over 100 frames of the synthetic
  `scene`.
- Old against new, before the scripts are deleted: three clips of 4 seconds at 24 frames a second, 640 by
  360, written as folders of PNG and as MP4 with the project's own writer: `visual-noise` at the top of its
  ranges on a flat grey of 128, `brightness-alteration` at the top of its ranges on the synthetic `scene`,
  and `tests/profiles/example.json` at intensity 1 on the `scene`. For each: the old scripts' figures (most
  flashes of a block, largest share, whole frame) and the new command's. Say where they differ and by how
  much. Some difference is expected: the new luminance is taken before the blocks are averaged and the old
  one after, which matters most for the grain.

## Done when

Each with its command and last lines in the report, and each new test checked by breaking the code it
covers (`PYTHONDONTWRITEBYTECODE=1`).

- `tests/test_flash.py` holds at least these:
  - a flat frame gives its luminance in every block within 1e-9, for white exactly 1 and black exactly 0;
  - a chessboard of single black and white pixels, 64 by 36, gives 0.5 in every block within 1e-9, and not
    0.214;
  - a frame black on its left half and white on its right, with a width that divides by 32, gives blocks of
    exactly 0 and 1; with a width that puts the line inside a block, that block is the part worked out by
    hand;
  - odd and thin shapes (1 by 1, 7 by 3, 5 by 200, 333 by 17) give the frame's own mean luminance as the
    mean of the blocks within 1e-9;
  - a frame of the wrong type or shape raises;
  - `swings`: from 0.0, a rise to exactly `THRESHOLD` counts and one to `numpy.nextafter(THRESHOLD, 0)` does
    not (0.1 is not exact in binary, so the case is pinned from 0.0 and nowhere else); a fall from 1.0 to
    exactly `DARK` does not count and one to `numpy.nextafter(DARK, 0)` does; a swing between 0.85 and 0.95
    never counts; one between 0.75 and 0.95 does; a slow ramp counts once and never again while it keeps its
    direction; an empty series gives an empty array; and for 200 seeded random series the array form equals
    a plain loop over one series at a time written in the test;
  - `count` on a flat field of 4 seconds, built as an array of luminance and not as frames (no 8-bit grey has
    a luminance of exactly 0.25 or 0.5), whose value at frame `i` is `0.25 + 0.25 * (floor(i / fps * 2 *
    cycles + 1e-9) % 2)`, for 1, 2, 3, 4 and 6 cycles a second at 24 and at 30 frames a second:
    `worst_block` and `whole_frame` are the cycles a second, `over` is False up to 3 and True for 4 and 6,
    and `worst_share` is 1 where it is over (the reader of this order ran all ten with the script's state
    machine and got exactly those);
  - one block stepping the same way at 6 cycles a second, alone in a field held at 0.25: `over` True,
    `over_area` False, `worst_share` 1 / 576, `whole_frame` 0;
  - `fps` and `times = i / fps` give the same count for 12, 23.976, 24, 25, 29.97, 30 and 60;
  - uneven `times`: one worked example by hand, written out in the test's comment;
  - no frames, one frame, and half a second of frames give no error.
- `tests/test_cli.py`: `sensorium flash` on a folder of frames prints the count that `measure` gives, ends
  with 1 on a folder that flashes 6 times a second and with 0 on a still one, refuses a folder without
  `--fps`, and reads an MP4.
- `uv run pytest` passes with nothing skipped, no hash in `tests/golden/` moved, and `web/effects.json` is
  unchanged. `npm test` is not needed: nothing under `web/` or in a profile changes. Say so in the report.
- `grep -rn "flash_count\|block_luminance" --include=*.md --include=*.py --include=*.mjs .` finds only
  `sensorium/flash.py`'s own names and their uses, outside `docs/work-orders/`, `docs/reports/`,
  `docs/exchange/`, `docs/EFFECTS.md` (its lines record past measurements and keep the scripts' names),
  `.claude/worktrees/` and `.git`.

## Report

`docs/reports/FL-01.md`, on the order's branch, with the two tables of "Measure", which test copies were
swapped and which were left, and verified and not verified kept apart.
