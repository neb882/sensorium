# FX-68: a chamber with a floor, whose columns pass as the view goes down it

> **Status 2026-12-08:** written by the main session from what FX-66 left reading flat; not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheets below are the main check. A small report file with the sheets: `docs/reports/FX-68.md`.

**Branch:** `fx-68`, from the commit this order is on.

## Why

The owner asked for more depth in the DMT draft (2026-12-06). FX-63 gave `geometry` a chamber (`rooms`, `chamberAt`
in `web/effects/geometry.js`), and FX-66 made its walls fall into the dark and stood its pillars as columns, four a
side, with level tops and feet. FX-66's report (`docs/reports/FX-66.md`, "What still reads flat") leaves three things,
seen by the main session in its sheets:

- **No floor.** The walls are still a round tube. The columns' level feet stand on the coiled wall, not on a floor, so
  the room has no ground to stand in.
- **The columns stand still while the walls travel inward.** The room reads as fixed columns in front of moving walls,
  not as one room the view goes down.
- **The inner third is near black** (a twenty-sixth to a fortieth of the outer ring's light). It reads as a black hole
  round the eye more than as a far wall. FX-66's bound was a quarter at most; the report says a softer fall, about a
  sixth, would still pass.

## What to build

1. **A floor.** In a chamber stay the lower part of the view is a flat floor that runs from the bottom of the frame to
   the far end, under the eye. It carries the chamber's own pattern in perspective (its coils or tiles, in the stay's
   colours and look), so that its lines run toward the far end and its pattern grows finer with depth. It dims with
   depth as the walls do. The columns' feet stand on it: no gap and no overlap where a column meets the floor. A
   ceiling is your choice: the upper part may stay a curved vault or become flat; say which in the report and why.
2. **One room that the view goes down.** The columns move with the walls: as the walls' pattern travels toward the
   view, the columns come nearer by the same speed, pass out of the frame at its sides, and new ones come in at the far
   end, in order, never popping into being or out of it at a size a person can see (fade in from the dark at the far
   end, or come out of the dark the walls fall into). If the walls' travel is too fast for a walk down a room, slow
   both together; say what you chose.
3. **A far wall, not a hole.** The inner ring (0.25 to 0.3 of the half-height from the centre, as FX-66 measured)
   holds between an eighth and a quarter of the outer ring's light (linear), measured as FX-66 measured it. The eye
   stays as clear as it is now.
4. **Nothing else moves.** Every stay that is not a chamber draws the pixels it draws today, and `rooms` 0 changes no
   pixel. The draft's figures change only if a chamber cannot be drawn well without; say which and why.

Every figure you choose is guessed; say so in the report.

## Checks

1. **Sheets** (the main check), in `docs/reports/FX-68/`, each under 400,000 bytes, with a line under each tile that
   says what it shows:
   - The DMT draft at 1, a version whose stays include a chamber (find one with `placesOf`; say which version and
     time), before and after, at three times in one chamber stay (its first second, the middle, its last second).
   - `geometry` alone with `rooms` 1, before and after, at the same three moments.
   - One strip of six frames 0.2 seconds apart in the chamber, after only, so that a reader can see the columns come
     nearer and pass.
2. **Light:** the inner ring's light over the outer ring's, linear, at the three moments of each sheet, before and
   after. Between an eighth and a quarter after.
3. **The columns move:** a column's middle tracked over one second in the chamber stay (by the module's own figures,
   or measured from the frames): its distance from the centre grows, and it grows at the rate the walls' pattern
   travels, within a third. Fails today (the columns stand still).
4. **No pop:** over 10 seconds of a chamber at 30 frames a second, no column's share of the frame changes by more than
   its own size in a frame, except at the frame's edge where it leaves.
5. **Nothing else moves:** the existing tests of `geometry` that hold pixels or hashes for stays that are not a
   chamber, and for `rooms` 0, pass unchanged (`web/tests/geometry*.test.mjs`). A test that holds the chamber's own
   pixels may change; say which and why.
6. **Repeatable:** two runs of the same version and time give the same chamber frame.
7. **Flashing:** the count of a clip of the chamber stay (`tools/page_clip.mjs` and `uv run sensorium flash`), before
   and after. Within the limit or over it, say so; no change to the guard.
8. Break check: hold the columns still again (taken back after). Check 3 fails. Paste the failing line.
9. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/effects/geometry.js` (the chamber's code only, `chamberAt` and what only it uses), its tests, a look tool under
`tools/` if you need one, `web/README.md` (the chamber's lines), `docs/TESTS.md` and the report. The DMT draft only if
item 4 says so. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
