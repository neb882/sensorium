# FX-92: with eyes open, LSD's patterns are straight-edged and sharp

> **Status 2026-12-24:** written, not read against the code yet and not started.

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
`web/profiles/lsd-draft.json`, `web/tests/draft-lsd.test.mjs`, `tests/test_draft_bars.py` only where a bar names what this changes, `docs/EFFECTS.md` (the two effects),
`docs/page/prototypes.md`, `docs/reports/FX-92.md` and its folder.

May not touch: the psilocybin draft, any `closed` list, `web/lib/`, the profile's other effects. Psilocybin's pictures do not change by a pixel.

## Do

1. **An angular relief.** Give `surface-relief` one parameter, `corners`, 0 to 1, default 0, not a strength. At 0 it draws what it draws
   today, to the byte. At 1 its ridges are straight runs that keep to a few directions and turn at sharp corners, and what would have been a
   whorl is a nest of straight-sided figures: diamonds, hexagons, stars. They still follow the grain of a surface where it has one, still stick
   to the scene, and still swell and sink. How is yours to choose. Two ways that may serve: measure the distance to a whorl's middle
   with a many-sided rule in place of a round one, and hold the ridges' direction to the nearest of a few within a cell.
2. **More of the lattice.** `surface-geometry` at the draft's 0.75 to 1 covers textured ground, leaves and dark places, not one patch in
   a corner. Find out first why so little of it shows on `web/scenes/hillside.jpg` and on a dark, mossy picture, and write the reason in the report. A plain sky
   takes none, as now.
3. **The draft.** LSD takes `corners` 1. Lines are crisp and thin, their own colours are cyan, magenta, violet and gold and lie in the lines
   alone, and the scene reads through them: each surface keeps its hue (the owner, 2026-12-06). Behind closed eyes the owner found the first colours a little too neon. No strength falls from 0.5 to 1, and add or remove no
   entry, since an effect's seed comes from its place in the list. Each figure guessed, each changed entry with its `source`.
4. Look as you go, at full size: `node tools/compare.mjs OUT.jpg --pictures web/scenes/hillside.jpg,web/scenes/room.jpg --profiles OLD,NEW --levels 0.5,1 --height 720`.

## What would be wrong

A grid laid over the picture like a net. Graph paper. Lines that stay on the screen when the camera moves. Noise so fine that it reads as grain.
A scene that can no longer be read: 55 to 85 percent of it still reads in the videos.

## Done when

- With `corners` 0 `surface-relief` draws the same bytes as the branch it started from, over three pictures, two seeds and two times. The psilocybin draft at 0.5 and 1 likewise.
- A test shows that `corners` 1 is angular where 0 is not: over the ridges it draws on a flat textured picture, the directions gather
  on a few values. The builder chooses the measure and the bar from both ends' figures, and gives them in the report. It fails with the parameter not read.
- On the hillside picture at 1, the lattice covers at least twice the share of the ground that it covers today. Say how it was counted.
- What the two effects promise today still holds in their tests: repeatable, no jump over a slider, they stick to a moved scene,
  a plain sky stays clean, a portrait frame and a one-pixel frame draw.
- `node tools/count_reads.mjs` for the draft at 1: no more than a tenth above what it reads now. The lighter drawing of PF-03 is not given back.
- `node --test` on the two effects' files, `draft-lsd`, `draft-psilocybin`, `prototype`, `cost` in `web/tests/`, and the quick Python tests in `CLAUDE.md`,
  "Checks". Break the code for the first check once, and say which test failed. CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-92/`, each a JPEG under 400,000 bytes: old and new side by side at 1 on the hillside
and the room at 720 rows, a crop of each at full size, a strip of eight frames over four seconds, and a sheet of versions 0 to 3. Give the milliseconds a frame at 640 by 360 and the count of
`uv run sensorium flash FOLDER --fps 24` over 192 frames at 1. Say what still looks wrong to you.
