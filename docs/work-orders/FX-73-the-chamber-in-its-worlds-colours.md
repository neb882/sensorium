# FX-73: the chamber's walls in their world's colours, with ornament at more than one scale

> **Status 2026-12-08:** written by the main session at 23:09, from its look at the DMT top over seven versions at 20, 35,
> 50 and 70 seconds (`docs/LOG.md`, 23:09), and reply 045 part C's "ornament at several scales on every surface".
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-73.md`.

## Why

The DMT draft's top shows five places: the wheel, the being, the hall, the being over the hall and the chamber (FX-49,
FX-63). Drawn at 960 by 540 through the page's API, the wheel, the hall and the being are crisp and dense in their world's
colours. The chamber is not. Its walls read as a pale grey-white swirl in every world: in version 0 at 20 seconds (world
`cold`) a lavender-white smear, in version 2 at 70 seconds a pale green-grey one. The coloured figures on them (8 cells
round, diamonds and eyes) are large and few, and most of the wall is the ground of fine stripes between them, lit along
each tube's crest with a highlight that is a third white. That ground and that light are what the eye takes in, and they
are near grey. The floor's tiles carry more colour than the walls do.

The cause, read from the code (`chamberAt` and `chamberCell`, `web/effects/geometry.js` lines 1349 to 1500): the ground
is `Paint(0.35 + 0.3 * gp.x, 0.5 * gp.y, ...)`, a middle fill with half lines, which a filled look draws as a pale blend of
its colours; each tube's shade runs from 0.06 in the groove to 1 on the crest over all of it; and the highlight is
`0.55 * pow(c, 12)` of a colour 65 percent white. Every figure here is the main session's reading, not a measure.

## What to build

The chamber's walls and floor in their world's own colours, with ornament at more than one scale, as the hall and the
being already are. Keep the room's shape: the vault and its coils, the floor, the far fall into the dark (FX-66, FX-68),
the travel, the breath, the eye at the far end and the columns. Change only how a wall and a tile are painted.

1. **The ground.** The ground between the figures is the look's own dark ground with line work on it in the look's
   colours (as a hall's ground is drawn: lines on dark), not a pale middle fill. Its share of near-white or near-grey
   pixels falls (check 1).
2. **Two scales of figure.** Between the large diamonds and eyes, a second row of small figures about a third their size
   (a small diamond, a dot ringed, or the hall's own sign for the look; the choice is yours, say which), so that a cell has
   ornament at two sizes. Keep the large figures as they are.
3. **The light.** The crest's highlight takes the look's first colour (`lookColour(0)`) with at most 15 percent white
   (today 65 percent). The groove's dark stays. The tube still reads as round.
4. **The floor** takes the same ground and small figures as the walls.
5. **Nothing else.** No other place changes a pixel: the wheel, the being, the hall, the being over the hall, a flare, a
   fall to black, a dissolve and the way in are the same bytes as before (check 3). `rooms` 0 changes nothing. The
   chamber's far end keeps FX-68's share of the near light (its test, `geometry-rooms.test.mjs`, passes, or say which bound
   moved and why).

Every new figure is guessed; say so in the comment and in `rooms`' `does` line, where you add one sentence on what changed.

## Checks

Measure today's figures before you edit, from the commit this order is on, and give them beside the new ones. Draw through
the page's API (`render`, a still) as `tools/fx68_look.mjs` does with `"api": true`, on `docs/images/forest.png` at 960 by
540, the DMT draft at 1: version 0 at 20 seconds and version 2 at 70 seconds (both chambers), and the chamber of three more
versions in other worlds (find them with `placesAt` of `web/lib/sound/render.js`, as `web/tests/sound-places.test.mjs`
does; say which versions and worlds).

1. **Less grey.** In the wall's part of each frame (not the eye's disc of radius 0.19, not the columns, not the floor;
   say how you mask it), the share of pixels whose HSV saturation is under 0.2 and value over 0.35 falls to under half of
   today's, in each of the five frames.
2. **More fine detail.** In the same part, the mean absolute difference between each pixel and the mean of its 5 by 5
   neighbourhood (on the luminance, 0 to 255) rises by at least a half over today's, in each frame. The large figures
   alone are not enough to pass it.
3. **Nothing else moves.** Frames of a wheel, a being, a hall and a being over the hall stay (one each, from versions whose
   places you name), a flare and a fall to black mid-change, and the way in at 0.7, are byte-for-byte today's. `rooms` 0
   over a chamber's time is today's bytes.
4. **Flashing.** Count a 6 second clip of a chamber stay (version 0 from 15 seconds) with the page's flash count, before
   and after, and give both. It may not rise by more than 0.5.
5. **Every existing test** of `web/tests/geometry-rooms.test.mjs`, `geometry.test.mjs`, `geometry-forms.test.mjs` and
   `geometry-worlds.test.mjs` passes, with no bound loosened. If one fails because a figure the order changes is pinned
   there, say which, and change only that figure.
6. **Breaks.** (a) The ground's fill put back to today's: check 1 fails. (b) The small figures left out: check 2 fails.
   Restore each and say what failed.
7. **The look.** One sheet: the five chamber frames before and after, side by side, at 960 wide, and one frame of each
   other place after (to show they are unchanged). A .jpg under 400,000 bytes in `docs/reports/FX-73/`. Say what you see.

## Bounds

`web/effects/geometry.js` (only `chamberCell`, `chamberAt`, `chamberFar`, `evenLook` and the constants they use, and
`rooms`' `does` line), `web/tests/geometry-rooms.test.mjs` (new tests, and only figures check 5 allows), a look tool if
you need one (`tools/fx73_look.mjs`, a copy of `tools/fx68_look.mjs`), `web/effects.json` and `web/prototypes.json` only
as their own commands write them, the row of `docs/TESTS.md` for the touched test file, and the report. Not the DMT
draft, not any other place's code, not the worlds' colours. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json`
and `docs/LOG.md`. Run `npm test` for the touched test files and the quick Python tests before each commit, push to
`fx-73`, and read the CI run on your head.
