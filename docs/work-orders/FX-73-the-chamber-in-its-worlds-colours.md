# FX-73: the chamber's walls in their world's colours, with ornament at more than one scale

> **Status 2026-12-08:** written by the main session at 23:09, from its look at the DMT top over seven versions at 20, 35,
> 50 and 70 seconds (`docs/LOG.md`, 23:09), and reply 045 part C's "ornament at several scales on every surface"; read by
> `sn-reader` and rewritten at 23:30 from its findings (the crest's light, not the ground, makes most of the grey; the
> depth tests hang on `evenLook`; bounds set from its measures). For a builder. Page only. Page tests, one round and a
> look. A short report with its sheet: `docs/reports/FX-73.md`. Round 1 built
> (2d70374), CI passed (run 48196327237); round 2 written at 01:12 from the main session's look: 16 cells round. Round 2 built (0276775), CI passed (run 48206943432), merged into the session branch at 02:31 (e8106f8).

## Why

The DMT draft's top shows five places: the wheel, the being, the hall, the being over the hall and the chamber (FX-49,
FX-63). Drawn at 960 by 540 through the page's API, the wheel, the hall and the being are crisp and dense in their world's
colours. The chamber is not. Its walls read as a pale grey-white swirl in every world, and the floor's tiles carry more
colour than the walls do.

The reader measured it, on `docs/images/forest.png` scaled to 960 by 540 (Lanczos), the DMT draft at 1, in the vault's
part of the frame only. "Grey" is the share of pixels with HSV saturation under 0.2 and value over 0.35; "fine detail" is
the mean absolute difference between a pixel's luminance (0 to 255) and the mean of its 5 by 5 neighbourhood.

| Frame | World and room | Grey | Fine detail |
|---|---|---|---|
| version 0 at 20 s | `cold`, no columns | 0.084 | 2.84 |
| version 2 at 70 s | `neon`, columns | 0.290 | 3.30 |
| version 3 at 70 s | `rainbow` | 0.193 | 4.44 |
| version 4 at 35 s | `rainbow`, large columns | 0.373 | 3.55 |
| version 5 at 20 s | `neon` | 0.294 | 5.63 |
| version 7 at 70 s | `rainbow` | 0.291 | 5.46 |

The cause, in `web/effects/geometry.js` (`chamberCell` near line 1352, `evenLook` near line 1391, `chamberAt` from line
1405 to about 1558):

1. **The crest's light, first.** Each tube of the vault is lit along its crest with `highlight = 0.55 * pow(c, 12.0) *
   shown` of `mix(vec3(1.0), lookColour(0), 0.35)`, a colour 65 percent white, added over the look. The floor's tiles
   have the same light at 0.3 (`highlight = 0.3 * pow(cv, 12.0) * shown`, near line 1474). This makes most of the grey.
2. **The ground, second.** Between the figures the ground is `Paint(0.35 + 0.3 * gp.x, 0.5 * gp.y, 0.0, 2.0, 1.0)`, a
   middle fill with half lines, which a filled look draws as a pale blend of its colours.
3. **Wide bands.** Eight cells round the vault (`s = 8.0 * at / TAU`), each tube shaded from 0.06 in the groove to 1 on
   its crest, so the eye takes the wall in as a few broad smooth bands. The figures are large and few.

The reader tried the first two alone (a dark ground with lines, the light 85 percent look colour): the grey fell, but
fine detail rose only 1.26 to 1.44 times, and the main session's look at its frame found the wall pinker but still a
broad smooth swirl. The second scale of figure and the bands must carry the rest.

## What to build

The chamber's walls and floor in their world's own colours, with ornament at more than one scale, as the hall and the
being already are. Keep the room's shape: the vault and its coils, the floor, the far fall into the dark (FX-66, FX-68),
the travel, the breath, the eye at the far end and the columns. Change only how a wall and a tile are painted.

1. **The light.** The crest's highlight on the walls and on the floor takes the look's first colour (`lookColour(0)`)
   with at most 15 percent white (today 65 percent). The groove's dark stays. The tube still reads as round.
2. **The ground.** The ground between the figures is the look's own dark ground with line work on it in the look's
   colours (as a hall's ground is drawn: lines on dark), not a pale middle fill.
3. **Two scales of figure.** Small figures about a third the size of the large diamonds and eyes, at the cell's corners,
   each drawn as four quarters that meet across the four cells there, so that no figure is cut at a cell's edge. A small
   diamond, a ringed dot, or the hall's own sign for the look: the choice is yours, say which. They fade out with depth
   before the large figures do, by a threshold of their own (nearer than `shown`'s), so that far in they do not shimmer.
   Keep the large figures as they are.
4. **The bands, if the sheet still shows them.** If, after 1 to 3, the frames still read as broad smooth bands, you may
   do one of: raise the groove's dark (the 0.06 of `shade`) so that the shade's range is narrower, or draw 16 cells round
   in place of 8. Say which, and show the sheet before and after it. Do neither if the sheet does not need it.
5. **The far end.** `evenLook` is the mean of four of today's paints (the ground's 0.35 and 0.65, the diamond's 0.775,
   the eye's 0.7), scaled by `CHAMBER_EVEN`; far in the wall fades to it, and the depth tests measure that fade. Change
   its paints to the means of the new ground and figures, and `CHAMBER_EVEN` if needed, so that these tests of
   `web/tests/geometry-rooms.test.mjs` pass with no figure in them changed: the ring 0.8 to 0.9 four to eight times the
   ring 0.25 to 0.3 (line 267), the walls beside the eye an eighth to a quarter of the outside (line 290), and the same
   share with the columns off (line 534). Say what you changed and the figures each test prints, before and after.
6. **The columns.** The pillars test (line 336) passes unchanged. A darker wall can hide a dark column from its
   difference of 8 levels: if it does, light the column or its edge, not the test.
7. **Nothing else.** No other place changes a pixel: the wheel, the being, the hall, the being over the hall, and a flare,
   a fall to black or a dissolve between two places neither of which is a chamber (check 3). `rooms` 0 changes nothing.

Every new figure is guessed; say so in the comment and in `rooms`' `does` line, where you add one sentence on what
changed. `web/effects.json` and `web/prototypes.json` need no change unless that sentence is in one of them; if it is,
write it with its own command.

## The copy of today's module

As FX-63 and FX-68 did, keep today's module for the tests: `web/tests/geometry-colours-before.mjs`, made from
`git show <this order's commit>:web/effects/geometry.js` with the header, the import and the program keys that
`web/tests/geometry-chamber-before.mjs`'s header names, its sha256 pinned in the test file. The tests and the look tool
draw today's frames with it, in the same page as the new ones, so "today's" figures are measured, not remembered. It is
about 117,000 bytes, under the limit of 400,000.

## Checks

Draw through the page's API (`render`, a still) as `tools/fx68_look.mjs` does with `"api": true`, on
`docs/images/forest.png` scaled to 960 by 540 (Lanczos; the file is 640 by 360: scale it into `out/` or a temporary
folder, or in the page), the DMT draft at 1. Five chamber frames, in five worlds:

| Frame | World |
|---|---|
| version 0 at 20 s | `cold` |
| version 2 at 70 s | `neon` |
| version 3 at 70 s | `rainbow` |
| version 9 at 20 s | `gold` |
| version 13 at 35 s | `ember` |

Say which look (filled, outlines on black, one colour) each frame draws. If a version's chamber is not at that time on
the order's commit, find another of that world with `placesAt` of `web/lib/sound/render.js`, as
`web/tests/sound-places.test.mjs` does, and say which.

**The mask: the vault only.** Not the eye's disc (radius 0.19, in units of half the frame's height, from the centre),
not the floor (below the horizon, where the view's slant is over `asin(CHAMBER_FLOOR)`; say how you computed it), not
the columns (pixels that differ by more than 8 levels between the frame with its columns and without, through
`drawWith` or `draftColumnMask` of `geometry-rooms.test.mjs`).

1. **Less grey.** In each frame's mask, the grey share (as above: saturation under 0.2, value over 0.35) is under 0.6 of
   today's.
2. **More fine detail.** In each frame's mask, fine detail (as above) is at least 1.35 times today's.
3. **Nothing else moves.** Against today's module, byte for byte: one frame each of a wheel, a being, a hall and a being
   over the hall, from stays that are not next to a chamber (a change into or out of a chamber draws the chamber under
   its cover); a flare and a fall to black between two such places, a quarter of the way through the cover, not the
   middle; and `rooms` 0 over a chamber's time. Name the versions and stays.
4. **Flashing.** Make a 21 second video of `forest.png` held still (`ffmpeg -loop 1 -i docs/images/forest.png -t 21 -r 30
   -vf scale=960:540:flags=lanczos -pix_fmt yuv420p out/fx73/forest-21s.mp4`), and render it with `node
   tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/fx73/forest-21s.mp4 --intensity 1 --version 0
   --seconds 21 --out out/fx73/today.mp4`, no rise, in a checkout of the order's commit before you edit, and again with
   `--out out/fx73/after.mp4` on your head (version 0's chamber runs about 9.5 to 21.5 seconds).
   Cut 15 to 21 seconds of each and count them with `uv run sensorium flash`. Give both counts; the new may not be more
   than 0.5 over today's.
5. **Every existing test** of `web/tests/geometry-rooms.test.mjs`, `geometry.test.mjs`, `geometry-forms.test.mjs` and
   `geometry-worlds.test.mjs` passes, with no figure in a test changed. If a test cannot pass without one, stop and
   report which and why. (The rooms file takes about 4 minutes.)
6. **New tests** in `geometry-rooms.test.mjs` for checks 1, 2 and 3, each drawing today's frames with the copy.
7. **Breaks.** (a) The crest's light put back to 65 percent white: check 1 fails. (b) The ground and the small figures
   both put back as today: check 2 fails. Restore each and say what failed and with what figures.
8. **The look.** One sheet: five rows, each a chamber frame today and after, side by side at 480 wide each, and one row
   of the other four places after. A .jpg under 400,000 bytes in `docs/reports/FX-73/`. Say what you see, frame by frame.

## Bounds

`web/effects/geometry.js` (only `chamberCell`, `chamberAt`, `chamberFar`, `evenLook` and the constants they use, and
`rooms`' `does` line), `web/tests/geometry-rooms.test.mjs` (new tests and their helpers only), the copy
`web/tests/geometry-colours-before.mjs`, a look tool if you need one (`tools/fx73_look.mjs`, from
`tools/fx68_look.mjs`), the row of `docs/TESTS.md` for the touched test file, and the report with its sheet. Not the DMT
draft, not any other place's code, not the worlds' colours. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json`
and `docs/LOG.md`. Run `npm test` for the touched test files and the quick Python tests before each commit, push to
`fx-73`, and read the CI run on your head.

## Round 2 (01:12): sixteen cells round

The main session looked at round 1's sheets. Round 1 met its checks, and every wall now takes its world's colour. The
broad bands still lead the eye, as the report says. The trial at 16 cells round (`FX-73/sixteen-cells.jpg`) breaks
them into a wall dense with figures, and is the better picture in all five frames. It failed check 1 on the rainbow frame
only (grey 0.71 of today's), from the large figures' pale outlines, which check 1 was not meant to judge: its purpose is
the grey-white ground and crests of today's walls.

First merge the session branch (`origin/ccr-3336c323-o8d9o0`) into `fx-73`: it carries HK-26 and HK-28 (six browser
shards of two files at a time).

1. **Sixteen cells round** on the walls, with the groove's dark at whichever of 0.06 and 0.25 you judge the better on
   the sheet; say which and why. The floor as in round 1.
2. **Check 1 on the ground and crests.** Its mask also leaves out the large figures, found as the columns are: the pixels
   that differ by more than 8 levels in a channel from the same frame drawn with the large figures off, in each frame by
   its own figures (today's with the copy, the new with the module). A way to draw without the large figures may be added
   for the test, as `info.pillars` is. The bound stays: under 0.6 of today's grey in all five frames. Give the whole-mask
   figure of round 1 beside it as well.
3. **Checks 2, 3 and 4** as in round 1, again: fine detail at least 1.35 times; nothing else moves; flashing no more
   than 0.5 over today's.
4. **Every existing test** as round 1's step 5, with no figure changed; the depth tests' printed figures before and after.
5. **The time to draw.** The chamber at 960 by 540: the median of 30 draws of version 0 at 20 seconds, today's module
   and the new, in the same page. The new may take at most 1.3 times today's.
6. **Breaks.** (a) as round 1's. (b) as round 1's. (c) Eight cells round put back: the sheet's look is the judge there,
   not a test; no test is owed for the count.
7. **The look.** The sheet again (five rows today and after, and the other four places), under 400,000 bytes. Say what
   you see, frame by frame, and whether the small diamonds still read as figures among 16 cells.

