# FX-68: a chamber with a floor, whose columns pass as the view goes down it

> **Status 2026-12-08:** written by the main session from what FX-66 left reading flat; read by a reader (eleven findings, written in below: the direction of travel, how a column is measured, the floor's seam with the breathing wall, the eye, the times and the "before" frames); a builder started on `fx-68` at 13:09; built (`docs/reports/FX-68.md`), CI passed on c075f47, its four sheets looked at, merged into the session branch at 16:21; `main` after CI.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look: the sheets below are the main check. A small report file with the sheets: `docs/reports/FX-68.md`.

**Branch:** `fx-68`, from the commit this order is on.

## Why

The owner asked for more depth in the DMT draft (2026-12-06). FX-63 gave `geometry` a chamber (`rooms`, `chamberAt`
in `web/effects/geometry.js`), and FX-66 made its walls fall into the dark and stood its pillars as columns, four a
side, with level tops and feet. FX-66's report (`docs/reports/FX-66.md`, "What still reads flat") leaves three things,
seen by the main session in its sheets:

- **No floor.** The walls are still a round tube. The columns' level feet stand on the coiled wall, not on a floor, so
  the room has no ground to stand in.
- **The columns stand still while the walls travel.** The room reads as fixed columns in front of moving walls, not as
  one room the view goes down.
- **The ring round the eye is near black** (a twenty-sixth to a fortieth of the outer ring's light). It reads as a black
  hole round the eye more than as a far wall. FX-66's bound was a quarter at most; the report says a softer fall, about
  a sixth, would still pass.

Prior art in this repository: `web/effects/corridor.js` (FX-64, the ketamine hall behind closed eyes) draws a floor and
a ceiling down a corridor. Read it before choosing how the floor is drawn.

## The main session's decisions (from the reader's findings)

These are fixed. Do not reopen them; say in the report if one cannot be held.

1. **A chamber is always walked forward.** Today a chamber stay's travel takes a random sign (`inwardSign`,
   `drawnPlace`, and `stayValues` multiplies `inward` by it), so about half of chamber stays travel away from the view.
   From now on a chamber's effective `inward` is always toward the view (the sign that makes the walls' pattern come
   nearer; for the DMT draft's `inward` of -0.5, that is -0.5). Keep the draw of `inwardSign` as it is, so that no
   other draw of the seed moves and every version's places stay the same; only `stayValues`' chamber branch stops
   using it for `inward`. `turnSign` is unchanged.
2. **The columns are placed by depth from the walls' own travel.** A column's depth comes from the travel without its
   wrap (the whole count of cells travelled plus `uTravel`, or a pitch that divides one cell of 0.625 in depth), so no
   column jumps when `uTravel` wraps. You may edit `ofPlace` (geometry.js near line 1882) and `stayValues` for chamber
   stays only. If the travel is too fast for a walk down a room, slow it in a chamber only and say by how much.
3. **The columns stand wholly on the floor at every moment.** The floor is a flat plane at the columns' feet (today
   `HEIGHT` 0.62 under the centre line). The round wall breathes (its radius moves between about 0.88 and 1.12), so
   today the line where the floor would meet it moves, and the columns' outer edges (0.67 from the centre line) can
   cross it. Choose one way to hold the seam still and clear of the columns: damp the breath to nothing toward the
   floor line, widen the floor, move the columns in, or lower the floor. Say which in the report and why. No column
   pixel may touch the wall's coil at its foot.
4. **The light falls by each surface's own depth.** The floor's depth is not the wall's: straight down at the same
   distance from the centre the floor is nearer. One law of light over depth serves walls, floor, ceiling and columns,
   each taken at its own depth, so that no angle is brighter than its depth says.
5. **The eye stays clear.** A column never covers the eye's disc: it is clipped by the disc or kept nearer than the
   disc's edge (a column's inner edge reaches the disc at a depth of about 2.2 and beyond). A column comes in at the far
   end by its own fade over about one second, not by the depth law alone (at depth 2.2 the law still gives about a
   third of the light).

## What to build

1. **A floor.** In a chamber stay the lower part of the view is a flat floor that runs from the bottom of the frame to
   the far end, under the eye. It carries the chamber's own pattern in perspective (its coils or tiles, in the stay's
   colours and look), so that its lines run toward the far end and its pattern grows finer with depth. It travels with
   the walls. The columns' feet stand on it (decision 3). A ceiling is your choice: the upper part may stay a curved
   vault or become flat; say which in the report and why.
2. **One room that the view goes down.** The columns come nearer at the walls' own speed in depth (decision 2), pass
   out of the frame at its sides, and new ones come in at the far end, in order, never popping into being or out of it
   (decision 5).
3. **A far wall, not a hole.** With the columns off, the ring 0.25 to 0.3 of the half-height from the centre holds
   between an eighth and a quarter of the light of the ring at 0.8 to 0.9 (linear), measured as FX-66 measured it. The
   eye stays as clear as it is now.
4. **Nothing else moves.** Every stay that is not a chamber draws the pixels it draws today, and `rooms` 0 changes no
   pixel. The draft's figures change only if a chamber cannot be drawn well without; say which and why.

Every figure you choose is guessed; say so in the report.

## Before you change the code

1. Copy today's `web/effects/geometry.js` to `web/tests/geometry-chamber-before.mjs`, as `geometry-rooms-before.mjs`
   was made for FX-63 (mend its relative imports if it needs them). It is the "before" of every sheet and of check 5.
2. Find the versions and stays you will use, with `placesOf` and `speeds(stayValues(...))`, and write them in the
   report:
   - a chamber stay with its pillars (`.pillars` true) for the strip and checks 3 and 4;
   - a chamber stay without its pillars for check 2 in the draft (the API path cannot force `info.pillars`; a Session
     can, as `tools/fx66_look.mjs` does);
   - a wheel stay and a hall stay in a version whose `rooms` is above 0, for check 5.

## Checks

The three moments of a stay are 1.5 seconds in, its middle, and 1 second before its end. At its first second a stay
is still under the change of place (`coveredAt`), so nothing is measured there. Measure light only where the cover is 0.

1. **Sheets** (the main check), in `docs/reports/FX-68/`, each under 400,000 bytes, with a line beside each tile (above
   it, as `tools/fx66_look.mjs` writes them, is fine) that says what it shows:
   - the DMT draft at 1, in the pillared chamber stay you found, before and after, at the three moments;
   - `geometry` alone with `rooms` 1, before and after, at the same three moments;
   - one strip of six frames 0.2 seconds apart in the pillared chamber, after only, so that a reader can see the
     columns come nearer and pass.
   Extend `tools/fx66_look.mjs` or write `tools/fx68_look.mjs` as you need (its `api: true` route does not pass
   `pillars` today).
2. **Light:** with the columns off, the ring 0.25 to 0.3 over the ring 0.8 to 0.9, linear, at the three moments of
   `geometry` alone and of the draft's unpillared stay, before and after. Between an eighth and a quarter after. Give
   the upper and lower halves of each ring apart as well (the floor is in the lower half).
3. **The columns move:** in the pillared stay, over one second, measure the column nearest the centre line on the row
   through the centre from the difference of the frame with and without the columns (as `geometry-rooms.test.mjs`
   near line 326 does). Take its depth as 0.55 over its middle's distance from the centre (in units of the
   half-height). Its rate of change must equal the walls' rate in depth, `|inward| / 1.6` depth units a second with the
   stay's effective `inward` (after any slowing of decision 2), within a third. The test measures frames, not a copy of
   the shader's figures in JavaScript. Fails today (the columns stand still).
4. **No pop:** over 10 seconds of the pillared chamber at 30 frames a second, from 1.5 seconds in, the pixel count of
   each column changes by no more than a quarter of its own in one frame, except where it leaves at the frame's edge.
   (A column that nears changes by about three percent a frame.)
5. **Nothing else moves:**
   - the existing tests that compare pixels for stays that are not a chamber and for `rooms` 0
     (`geometry-rooms.test.mjs` near line 174, `geometry-worlds.test.mjs` near lines 396 to 420) pass unchanged;
   - a new test draws the wheel stay and the hall stay you found, in a version with `rooms` above 0, and finds them
     equal to `geometry-chamber-before.mjs`'s at the same moments.
   These tests of the chamber's own pixels will change, and nothing else may: `geometry-rooms.test.mjs` near line 257
   (depth and contrast), near line 277 (the draft's light: add the floor of an eighth beside the bound of a quarter)
   and near line 322 (the pillars recede: it holds columns still at fixed widths, and must take moving columns; keep
   its clause that the eye's disc changes by 2 levels or less with the columns on and off). Say in the report what
   each now holds.
6. **Repeatable:** two runs of the same version and time give the same chamber frame.
7. **Flashing:** as FX-66 counted it. Make a 20-second moving-crop video from the forest frame, take it through the
   page with `tools/page_clip.mjs`, cut out the chamber's first 7 seconds and count them with
   `uv run sensorium flash`, before and after. Within the limit or over it, say so; no change to the guard.
8. **Break check:** hold the columns still again (taken back after). Check 3 fails. Paste the failing line.
9. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

- `web/effects/geometry.js`: the chamber's code (`chamberAt` and what only it uses), the chamber branches of
  `stayValues` and `ofPlace` (decisions 1 and 2), and nothing that a stay that is not a chamber draws.
- Its tests, `web/tests/geometry-chamber-before.mjs`, and a look tool under `tools/`.
- `web/README.md` (the `geometry` row's lines on the chamber), `docs/EFFECTS.md` (its line on `geometry`, if it names
  the chamber), `docs/TESTS.md` and the report.
- The DMT draft only if item 4 of "What to build" says so.
- No personal details, session identifiers or model names in any file. `docs/LOG.md`, `docs/PROGRESS.json` and
  `CLAUDE.md` are left to the main session.
