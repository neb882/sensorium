# FL-06: the flash count sees flashing patterns smaller than a block

> **Status 2026-12-03:** written by the main session. For Astra (`AGENTS.md`). It changes the flash count: build it as an added check that can only refuse more, never less.

**Branch:** `astra-fl-06`, from `origin/main`.

**Why.** `CLAUDE.md` records the hole: the count averages light over blocks of an 18 by 32 grid, so stripes 4 pixels
wide that reverse every frame count 0 flashes. On a 1080-line frame a block is 60 pixels. A pattern of 8 to 30
pixels that reverses is larger than what the standard excuses and smaller than what the count sees. FX-36 and
FX-37 draw exactly such patterns, moving. Their orders carry their own test, but the count that guards every
render should not have the hole.

## Do

1. **Read the standard first.** [WCAG 2.2's general flash and red flash
   thresholds](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds) excuses flashing that is a
   fine, balanced pattern with elements under 0.1 degree of the visual field. Quote the sentence you rely on, with
   its link. Work out 0.1 degree in pixels for the viewing set-up `CLAUDE.md` already assumes (a 24-inch or
   27-inch screen at 60 cm): it is the smallest pattern the count must see.
2. **A second, fine count, in Python (`sensorium/flash.py`) and in the page (`web/lib/flash.js`).**
   - Fine blocks of that size (scaled with the frame's height).
   - A fine block flashes as a coarse block does: the same swing in light, the same counting of opposing changes.
   - The area rule is the standard's: within any window the size of the coarse count's window, the share of fine
     blocks flashing more than 3 times in a second must be under a quarter.
   - A clip is refused if either count refuses it. The existing count's figures do not change.
3. **Cost.** Say what the fine count adds to a 1080p render's time in Python, and to a frame's time in the page's
   software renderer. If it is over a fifth, count on every second fine block in a checkerboard and say what that
   misses.
4. **The page's guard** softens on the fine count as it does on the coarse one.
5. `CLAUDE.md`'s rule (the sentence on fine patterns), `web/README.md` ("Counting flashes"), `docs/TESTS.md`.

## Checks

- Stripes 8, 16 and 30 pixels wide at 1080 lines that reverse every frame are refused. Stripes 2 pixels wide (under
  0.1 degree) are not, and the report says why that is the standard's choice.
- Every clip the existing tests accept is still accepted, and every clip they refuse is still refused.
- White noise that changes every frame is not refused by the fine count alone (the standard's own example).
- Break checks, with `PYTHONDONTWRITEBYTECODE=1`: make the fine block twice as large, and the 8-pixel test must
  fail. Skip the fine count in `render`, and a render test must fail.
