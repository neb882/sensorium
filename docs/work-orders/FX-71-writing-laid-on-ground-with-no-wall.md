# FX-71: writing laid on the ground where there is no wall

> **Status 2026-12-08:** written by the main session at 18:57 from a sweep of the five drafts over the forest picture. Not read yet.
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-71.md`.

**Branch:** `fx-71`, from the commit this order is on.

## Why

The deliriant draft (`web/profiles/deliriants-draft.json`) draws `projections`, a page prototype (FX-41): pages of
made-up writing, a line drawing and a row of wire frames, from the deliriant rooms of reference videos 2 and 4, where
pages stay on a wall. DR-11 (2026-12-06) let a scene with no wall still get its page: where no rectangle of the
smallest size crosses no seam, the page goes on the cheapest free rectangle with the seam rule off (`fit` in
`placeItem`, about lines 219 to 232 of `web/effects/projections.js`).

The main session swept the five drafts through the page over `docs/images/forest.png` (`node tools/sweep.mjs`, 2026-12-08
18:54). From intensity 0.63 to 1 the deliriant draft puts a pale rectangle in a thin border, with a line of marks under
it, in the middle of the burnt hillside: the "plate" kind of page (about lines 705 to 715), its paper, its cloud and its
border. On a hillside there is nothing for a page to hang on, so it reads as a panel pasted on the picture, not as
something seen in the scene. It is the first thing a visitor sees of the deliriant draft on the page's default scene.

The pages stay as they are on a scene with a wall. Where there is no wall, the main session's call (guessed, not from a
source) is that the writing is seen in the ground itself: marks with no paper, no fill and no outline.

## What to build

Do not edit the profile. Every new figure is guessed and says so beside it. Nothing changes on a scene with a wall.

1. **A place knows how it was found.** `placeItem` marks a panel's place found with the seam rule off (the no-wall
   branch of `fit`) as having no wall, and keeps the mark with the place for the clip's life, as it keeps the place.
   The drawing (item 7) and the frames (item 8) are left as they are: they are lines only already.
2. **A page with no wall is its marks alone.** A panel whose place has no wall draws no paper, no cloud and no border,
   of any kind of page: only its marks (the writing, the diagram's lines and the plate's line of writing), mixed into
   the scene where the marks are, by the same `solid` and share as today. Outside the marks the scene is unchanged, so
   the page has no outline. A plate becomes its writing alone. Its edge fade stays.
3. **The marks show on any ground.** The ink of a page with no wall is the dark ink of a pale page where the ground
   under the place is lit, and the pale ink of a dark page where it is dark: dark ink where the place's mean linear
   light (the mean that `paper` is made from) is 0.03 or more, pale ink under it (guessed). The grain rule of DR-11
   stays.

## Checks

Use frame 96 of the page's test video (the moss photograph: lit, busy, no wall) and `docs/images/forest.png` for the
places with no wall, and the `room` scene of `tools/scenes.py` (a wall) for a place with a wall. Run `projections` alone
at the deliriant draft's values at intensity 1, and the whole draft at 1 for the look.

1. **No outline.** On both places with no wall, along a band 0.02 of the height wide just inside the page's rectangle,
   leaving out the pixels within 0.005 of the height of a mark, the mean change from the input is under 1 level. Give
   today's figure beside it.
2. **The marks are still seen.** On both, over the pixels of the marks, the mean change from the input is at least 0.6
   of today's over the same pixels. Give both figures.
3. **Ink by the ground.** On the moss frame dimmed to 0.04 of its linear light (`night` in `tools/scenes.py`), the marks
   are paler than the ground under them; on the lit moss frame they are darker.
4. **A wall is as it was.** The `room` scene, and the existing tests of `web/tests/projections.test.mjs`, give the same
   pixels as before the change.
5. **Intensity 0 and repeatability.** The draft at 0 is the input unchanged, and two draws of the same frame give the
   same pixels.
6. **Breaks.** (a) Ignore the no-wall mark (draw every page with paper): check 1 fails. (b) Draw no marks on a page with
   no wall: check 2 fails. (c) Always use the dark ink: check 3 fails. Restore each and say what failed.
7. **The look.** One sheet, before and after: the whole draft at 0.75 and 1 over the forest picture, the moss frame and
   the room. Put it in `docs/reports/FX-71/` (a .jpg under 400,000 bytes) and say in the report what you see.

## Bounds

`web/effects/projections.js`, `web/tests/projections.test.mjs`, the row of `projections` in `docs/TESTS.md`, the lines on
projections in `web/README.md` and `web/prototypes.json` if its text names how a page is drawn, and the report. Nothing
else. Run `npm test` for `projections.test.mjs` and the quick Python tests before each commit, push to `fx-71`, and read
the CI run on your head.
