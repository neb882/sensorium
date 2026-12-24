# FX-92: with eyes open, LSD's patterns are straight-edged and sharp

> **Status 2026-12-24:** read against the code and mended from what the reader measured. Not started.

**Branch:** `fx-92`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three
hours. Stop and report when the look is reached or the time is out.

## Decides

The owner, 2026-12-24: LSD's visuals, closed and open, "feel very angular, electric, defined", and mushrooms "more organic, round,
earthy". `docs/REFERENCES.md` says the same of the videos: on LSD the pattern on surfaces is fine, angular and half see-through, on mushrooms
rounded and flowing and in the scene's own colours (videos 18 to 23, "What they add"), with a fine angular lattice in cyan, magenta,
violet and gold that locks onto water, moss and rock (video 19), and a lacework of diamonds and mandalas on leaves (video 21).

Behind closed eyes both drafts do this now. With eyes open psilocybin does: broad strokes in whorls, some of them eyes. LSD does not. At 1 its
main pattern is `surface-relief`, thin lines that wave and wind into whorls, with `whorls` 0.8 as in psilocybin. The angular part,
`surface-geometry`'s stars, is faint and covers little: on moss at 1 hardly a star is seen, and on a snowy slope they stand in one corner and
on the fog. Turning `whorls` to 0 leaves waves. Raising `tone`, `edge` and `tint` makes the few stars stronger and brings no more of them.

## Files

May touch: `web/effects/surface-relief.js`, `web/effects/surface-geometry.js`, their tests in `web/tests/`, the open list of
`web/profiles/lsd-draft.json`, `web/tests/draft-lsd.test.mjs`, a new `web/tests/surface-relief-before.mjs`, `tests/test_draft_bars.py` only where a bar names what this changes, `docs/EFFECTS.md` (the two effects),
`docs/page/prototypes.md`, `docs/reports/FX-92.md` and its folder.

May not touch: the psilocybin draft, any `closed` list, `web/lib/`, the profile's other effects. Psilocybin's and DMT's pictures, which use `surface-relief` too, do not change by a pixel.

## Do

1. **An angular relief.** Give `surface-relief` one parameter, `corners`, 0 to 1, default 0, not a strength. At 0 it draws what it draws
   today, to the byte. At 1 its ridges are straight runs that keep to a few directions and turn at sharp corners, and what would have been a
   whorl is a nest of straight-sided figures: diamonds or hexagons. They still follow the grain of a surface where it has one, still stick
   to the scene, and still swell and sink. How is yours to choose. Two ways that may serve: measure the distance to a whorl's middle
   with a many-sided rule in place of a round one, and hold the ridges' direction to the nearest of a few, fixed in the scene, within a cell.
   At the draft's `size` of 0.016 a ridge is about 6 pixels of the field at 360 rows, a whorl's cell 26, and the smoothing reaches 6 to 7 each way, which rounds a corner off. A larger
   cell or less smoothing at `corners` above 0 is yours to take.
2. **More of the lattice.** `surface-geometry` at the draft's 0.75 to 1 covers textured ground, leaves and dark places, not one patch in
   a corner. The reader found two causes. A figure stands only where the whole of it lies inside its own patch (`figure`, line 185 on),
   which leaves wide empty borders: without that rule the share of the hillside's lower 55 percent that moves by more than 6 levels goes from 0.41 to 0.69. And
   green places take 0.6 less (line 93): without that, moss takes twice as much. The ceiling, `texture` and the variance rule hardly matter.
   - **Leaves and moss take as much as stone.** The videos show the pattern on them most of all (19, 20 and 21), so the rule and its
     test ("leaves, moss and grass take less than half of what stone does") go, and a test holds the new rule: at least 0.8 of what stone takes.
   - **Every figure stays whole and no line stands on a border of two patches.** That was a fault once and its test stays. Close the empty borders another
     way: patches that lie closer, small whole figures that fill in at a patch's edge, or one patch's tiling going on where its neighbour is bare.
   A plain sky takes none, as now.
3. **The draft.** LSD takes `corners` 1. Lines are crisp and thin, their own colours are cyan, magenta, violet and gold and lie in the lines
   alone. Today the relief's line runs through a whole rainbow (`surface-relief.js`, line 575) and `pastel` in `surface-geometry.js` has pink, gold, green and violet: at `corners` above 0 the
   relief takes the four, and `pastel`, which only LSD uses, changes to them. The scene reads through them, and each surface keeps its hue (the owner, 2026-12-06). Behind closed eyes the owner found the first colours a little too neon. No strength falls from 0.5 to 1, and add or remove no
   entry, since an effect's seed comes from its place in the list. Each figure guessed, each changed entry with its `source`.
4. Look as you go, at full size, on the hillside, the room and the moss path: `node tools/compare.mjs OUT.jpg --pictures web/scenes/hillside.jpg,web/scenes/room.jpg,web/photo.png --profiles web/profiles/lsd-draft.json --levels 0.5,1 --height 720`.
   The tool draws every profile with the shaders of the checkout it runs in, scales the sheet's tiles down, and names a tile by its profile's file name. So draw the old ones from a second checkout of the
   commit you started from, with the profile copied under another name, and join the full-size tiles yourself.

## What would be wrong

A grid laid over the picture like a net. Graph paper. Lines that stay on the screen when the camera moves. Noise so fine that it reads as grain.
A scene that can no longer be read: 55 to 85 percent of it still reads in the videos.

## Done when

- With `corners` 0 `surface-relief` draws the same bytes as before, over three pictures, two seeds and two times, and with the values the psilocybin and DMT drafts give it at 0.5 and 1. The
  module as it was is kept as `web/tests/surface-relief-before.mjs` for that, as `stepped-copies-before.mjs` is. Comparing 0 with the parameter left out proves nothing.
- A test shows that `corners` 1 is angular where 0 is not: over the ridges it draws on a flat textured picture, the directions gather
  on a few values. The builder chooses the measure and the bar from both ends' figures, and gives them in the report. It fails with the parameter not read.
- `surface-geometry` alone, with the values the draft gives it at 1 and `tone`, `edge` and `tint` as they are today: the share of pixels in the lower 55 percent of the frame that move by more than 20 levels,
  the mean of 5, 14 and 40 seconds, is at least 1.6 times today's on the hillside and on the moss path. Give both ends.
- What the two effects promise today still holds in their tests: repeatable, no jump over a slider, they stick to a moved scene,
  a plain sky stays clean, a portrait frame and a one-pixel frame draw. The tests of `surface-relief` that move the scene, look at a sky and draw a portrait run at `corners` 1 as well.
- `node tools/count_reads.mjs` for the draft at 1: no more than a tenth above what it reads now, 545 a pixel on the room and 559 on the hillside. The lighter drawing of PF-03 is not given back.
- `node --test` on the two effects' files, `draft-lsd`, `draft-psilocybin`, `prototype`, `cost` in `web/tests/`, and the quick Python tests in `CLAUDE.md`,
  "Checks". Break the code for the first check once, and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-92/`, each a JPEG under 400,000 bytes: old and new side by side at 1 on the hillside
and the room at 720 rows, a crop of each at full size, a strip of eight frames over four seconds, and a sheet of versions 0 to 3. Give the milliseconds a frame at 640 by 360 and the count of
`uv run sensorium flash FOLDER --fps 24` over 192 frames at 1 of a slow move over the hillside picture (`tools/page_clip.mjs --frames` on a video made from the still). Say what still looks wrong to you.
