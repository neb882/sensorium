# WB-08: a live guard against flashing in the page (plan)

> **Status 2026-12-02:** read by the orchestrator, who answered its decisions the same day ("The orchestrator's
> answers", at the end). It is turned into two orders, WB-09 and WB-10, which wait for the Python order FL-01 to
> reach `main`.

**For:** the orchestrator. **Written by:** the page lane.

## Why the page needs one

The hard rule: no render reaches a person before its flashing has been counted over the whole clip at its final
frame rate (`CLAUDE.md`). The Python path can keep it: a clip is rendered, counted with `tools/flash_count.py`,
and only then shown. The page cannot. It draws a visitor's video through the effects as it plays, so each frame
reaches a person the moment it is drawn, and no count over the whole clip can come first.

Today the page leans on two things:

- each effect's own cap (the grain's coarsest size was capped after it flashed; `MIN_PERIOD` of 2 seconds for a
  wave, `docs/PROFILES.md`, "The shortest period and flashing");
- the tick box for a profile with an effect marked `flicker` (none is marked today).

Neither covers what the page is about to draw. Waves (WB-06) and more effects make combinations nobody has
counted. `docs/PROFILES.md` already records one: a wave on `stops` of brightness alteration together with that
effect's own swell gave twice the flashes of the wave alone, because the effect multiplies the wave. A visitor
can also make flashes with the page's own controls by moving a slider back and forth.

## What it would do

Count the flashes in the pictures the page draws, as they are drawn, and soften the effects before the count
reaches the limit.

1. **The measure.** The same as `tools/flash_count.py`, so that the page and the Python count one thing: relative
   luminance averaged over a grid of blocks; a swing is a rise or fall of at least 0.1 whose darker end is under
   0.8; two opposite swings make one flash; the limit is 3 flashes in any one second (WCAG 2.x, 2.3.1, general
   flash, with the block grid standing in for its area rule). The grid is fixed in blocks, not pixels (for
   instance 16 by 9), so a small and a large video are counted alike.
2. **What it reads.** For each frame the page draws, the block luminance of the output and of the input, both
   made on the graphics card by one small pass each that averages the picture into the grid, and read back as a
   few hundred numbers. The page already reads back the whole frame each draw, so the cost is one small pass and
   one small read, not a new stall.
3. **Time.** Counted in the frames' own seconds, not in frames drawn. The page skips frames when it is slow
   (`web/README.md`, "Video"), so a count in frames would undercount. A skipped frame is a frame the person did
   not see, so the count is of what was shown.
4. **What the effects add.** A swing in a block of the output is counted against the effects only where the input
   made no swing of the same direction in the same block at that frame. The visitor's own video may flash; the
   guard does not hide that (decision 3 below), and it does not let the effects add to it.
5. **What it does when the count nears the limit.** The plan's proposal: a damper on the profile's strength. The
   page draws at `intensity * d`, where `d` runs from 1 down to 0. When the added flashes in the last second, in a
   quarter or more of the blocks, reach 2 (one below the limit), `d` falls toward 0 over a quarter of a second; it
   climbs back to 1 over 2 seconds once the count has been under 1 for a second. Falling and climbing are
   themselves slow enough not to flash (a fall of the whole effect in a quarter second is one swing at most). The
   page says on screen, in words, that it has softened the effects because they were flashing, and for how long.
   The alternative, holding the last safe frame, freezes the video and makes a jump when it lets go, so it is not
   proposed.
6. **The sliders.** A slider moved by the visitor is a change like any other: if moving one back and forth makes
   flashes, the damper softens them. Nothing stops the visitor from moving it.
7. **Where it does not apply.** A still picture has no time, so nothing can flash. "Save picture" saves a still.
   Saving a video is not built yet; when it is, the saved file is counted whole before it is offered, as the
   Python path's renders are.

## How it would be held to the reference

- A port of `tools/flash_count.py`'s swing counting to the page's script, held to the Python on the same block
  luminance arrays: the same swings at the same frames, the same count per second. The arrays are made at test
  time by a Python helper from synthetic clips: a flat field stepping between two greys at 1, 2, 4 and 6 times a
  second; one block flashing alone; slow ramps that cross 0.1 without turning back; brightness above 0.8 where
  nothing counts.
- The page's block luminance held to the Python's for the same frame within 0.002.
- In the page, with `clip` (WB-04): a profile of `brightness-alteration` with a wave of period 2 and the effect's
  own swell at period 2 (the case `docs/PROFILES.md` measured), driven at a rate that makes 4 flashes a second
  without the guard: with the guard, no one-second window of the drawn frames holds 3 or more flashes in a quarter
  of the blocks, and the damper's own changes are counted too.
- A video that flashes by itself at 4 a second, drawn with no profile: the guard does nothing (it counts what the
  effects add), and the page says that the video itself flashes (decision 3).
- A profile that does not flash: the damper stays at 1 and the pixels are those of the page without the guard,
  bit for bit.
- Timing in software and, by the worker on the owner's computer, on a graphics card: the cost per frame of the two
  small passes and reads at 1920 by 1080.

## What it does not prove

- The count stands in for WCAG's area rule with a block grid, as `tools/flash_count.py` does. The rule's red
  flash part (saturated red) is not counted by either. A separate, smaller check for saturated red would be a
  second order.
- The guard acts after a swing has been drawn: the first swings of a flashing combination reach the screen before
  the count rises. It keeps the rate under the limit; it does not make one swing impossible.
- It is measured on the page's own pixels, not on what a screen shows. A screen's brightness and the room are
  outside it.

## Decisions the orchestrator needs to make

1. Is a damper on intensity (proposal, point 5) the right response, or should the page stop drawing effects and
   show the input with a message until the visitor acts?
2. The margin: act at 2 flashes in a second (one below the limit), or lower?
3. The visitor's own video flashing at or above the limit: draw it as it is with a warning (proposal), or refuse to
   play it through the effects at all?
4. Does the guard replace the tick box for effects marked `flicker`, or sit beside it? The plan assumes beside it.
5. Should the Python renderer get the same guard, so that a render of the command line and of the page agree when
   it acts, or does the Python path stay "count first, then show"? The plan assumes the latter: the Python path
   can count first, and a guard there would change its pixels and hashes.

## Orders it would make

- **WB-a** (now WB-09): the swing counter in the page's script, held to `tools/flash_count.py`, and the block luminance pass
  held to the Python's. No change to what is drawn.
- **WB-b** (now WB-10): the damper and its message in the page's video path and in `clip`, with the tests above.
- If decision 5 is "the same in Python": a Python order first, settled with its hashes, then the page's.

## The orchestrator's answers (2026-12-02)

1. A damper on intensity, as proposed, with one addition: if it acts three times within a minute, it stays down,
   and the page says so, until the visitor presses a button to try again. [A damper that falls and climbs for
   ever is itself a slow pulse, and a combination that keeps tripping it should not keep being tried.]
2. Act at 2 flashes in a second. The damper's own fall and climb are counted like any other change.
3. A visitor's own video that flashes is drawn, with a warning in words. The effects may not add to it (point 4).
   Under "What it does not prove": an effect that makes a flash already in the input larger, without adding a
   swing, is not counted.
4. Beside the tick box, not in its place.
5. The Python path stays "count first, then show". The counting moves into the package first: the orchestrator's
   order FL-01 puts the swing counting of `tools/flash_count.py` and the block luminance of
   `tools/block_luminance.py` into `sensorium`, with tests. WB-09 is held to the package's function, not to the
   scripts. WB-09 is not started before FL-01 is on `main`, and WB-10 follows WB-09.

Also under "What it does not prove", from answer 3: an effect that makes a flash already in the input larger,
without adding a swing of its own, is not counted against the effects.
