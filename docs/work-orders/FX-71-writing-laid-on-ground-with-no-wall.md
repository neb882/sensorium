# FX-71: writing laid on the ground where there is no wall

> **Status 2026-12-08:** written by the main session at 18:57 from a sweep of the five drafts over the forest picture; read by a reader (the forest's page is placed by the wall rule, not DR-11's no-wall branch; check 3 could not fail on `night`; the marks needed a mask fixed outside the change; written in) and rewritten at 19:04; a builder started on `fx-71` at 19:05.
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-71.md`.

**Branch:** `fx-71`, from the commit this order is on.

## Why

The deliriant draft (`web/profiles/deliriants-draft.json`) draws `projections`, a page prototype (FX-41): pages of
made-up writing, a line drawing and a row of wire frames, from the deliriant rooms of reference videos 2 and 4, where
pages stay on a wall. A page goes on the cheapest free rectangle that crosses no seam (`seamOf`, `MAX_SEAM` 0.3,
`cheapest`, `placeItem` and its `fit`, about lines 141 to 249 of `web/effects/projections.js`). DR-11 (2026-12-06) let a
scene with no such rectangle anywhere still get its page, with the seam rule off.

The main session swept the five drafts through the page over `docs/images/forest.png` (`node tools/sweep.mjs`, 2026-12-08
18:54). From intensity 0.63 to 1 the deliriant draft puts a pale rectangle in a thin border, with a line of marks under
it, in the middle of the burnt hillside: the "plate" kind of page (about lines 705 to 715) at the draft's seed. On a
hillside there is nothing for a page to hang on, so it reads as a panel pasted on the picture. It is the first thing a
visitor sees of the deliriant draft on the page's default scene.

The reader ported `placeItem` and ran it (figures by that port, at the draft's seed):

| Scene | Branch | Seam | Mean cost | Spread |
|---|---|---|---|---|
| `room` of `tools/scenes.py` | wall | 0.037 | 0.184 | 0.110 |
| `docs/images/forest.png` | wall (seam just under 0.3) | 0.289 | 0.610 | 0.298 |
| the moss (`source.png`, and frame 96 of the test video) | no wall (DR-11) | 0.736 | 0.894 | 0.577 |
| the forest windows of the follow tests (seed 7) | wall | 0.281 to 0.296 | 0.345 to 0.515 | 0.16 to 0.33 |

The seam rule cannot tell a busy hillside from a wall: the placer picks the cheapest rectangle that passes, so its
choice sits near the limit. The mean cost does tell them apart in these four. The main session's call (guessed, not from
a source): where the ground under a page is busy or there is no wall, the writing is seen in the ground itself, as marks
with no paper, no fill and no outline. A page on a wall stays as it is.

## What to build

Do not edit the profile. Every new figure is guessed and says so beside it. Nothing changes on a page whose place is a
wall by the rule below.

1. **A panel's place knows whether it is on a wall.** A panel's place (items 0 to 2) has no wall when it was found by
   DR-11's no-wall branch of `fit`, or when its mean cost over its cells is 0.56 or more (guessed: between the follow
   tests' 0.515 and the forest's 0.61). `placeItem` keeps that mark on the place, with the mean linear light of its
   cells (the mean `paper` is made from, before its clamp), for the clip's life, as it keeps the place. The drawing
   (item 7) and the frames (item 8) are left as they are: they are lines only already.
2. **A page with no wall is its marks alone.** A panel whose place has no wall draws no paper, no cloud, no border and
   no filled band (the diagram's table header, `ink = max(ink, 0.25)`), of any kind of page: only its marks (the
   writing, the diagram's lines, the plate's line of writing), mixed into the scene where the marks are, by the same
   `solid` and share as today. Outside the marks the scene is unchanged, so the page has no outline. A plate becomes its
   line of writing alone. While two pages cross-fade (`uFade`), each page's marks have their own cover, and the two are
   mixed by the fade, so that the old marks fade and do not cut. The edge fade stays.
3. **The marks show on any ground.** The ink of a page with no wall is chosen by the kept mean light of its place, not
   by the page's dark or pale kind: the dark ink of a pale page (`uPaper * 0.08 * hue`) where the mean is 0.03 or more,
   the pale ink of a dark page (`uPaper * 1.6 * hue`) under it (guessed; the moss places' means are 0.039 to 0.047, so
   a scene dimmed to about 0.65 of its light crosses it). The grain rule of DR-11 stays.

## Checks

Measure today's figures before you edit, from the commit this order is on, and give them beside the new ones.

Use the deliriant draft's own values at intensity 1, read from `web/profiles/deliriants-draft.json` (its `solid` is 0.46
and its `frames` 0, not the values of the `DRAFT` constant in `web/tests/projections.test.mjs`), at 2 seconds. Run
`projections` alone with the draft's seed for it, `defaultSeed(5, 'projections')` (589408250: projections is the
draft's sixth effect), which gives item 0 a plate at 2 seconds. Also run seed 7, which gives writing, so that a writing
page and a plate are both held. Pictures: `docs/images/forest.png` (a wall by the seam rule, no wall by the cost), the
moss photograph `source.png` (no wall by DR-11), and the `room` scene of `tools/scenes.py` (a wall).

The marks' mask is fixed once, from a draw the change and the breaks do not alter: for instance a test-only switch
that makes the page output its marks' cover in place of the picture, or the same place and page drawn over a flat
mid-grey picture, taking the pixels that differ by 2 levels or more. Say which you used. Use the same mask for today's
figures, the new ones and every break.

1. **No outline.** On the forest and the moss, along a band 0.02 of the height wide just inside the page's drawn
   outline (the leaning quad of `leaningQuad` and `leanOf`, not the rectangle), leaving out the mask's pixels, the mean
   change from the input is under 1 level.
2. **The marks are still seen.** On the forest and the moss, over the mask's pixels, the mean change from the input is
   at least 0.6 of today's over the same pixels.
3. **Ink by the ground.** The moss dimmed in the test to 0.5 of its linear light (a place with no wall whose mean is
   about 0.023, under 0.03): the marks' mean light is at least 3 levels above the ground's under the mask, before the
   marks. The lit moss: at least 3 levels below.
4. **A wall is as it was.** The `room` scene at both seeds, and every existing test of `web/tests/projections.test.mjs`,
   give the same result as before. If an existing test's place crosses the cost rule, stop and report it with its
   figures; do not change the test.
5. **Intensity 0 and repeatability.** The draft at 0 is the input unchanged, and two draws of the same frame give the
   same pixels.
6. **Breaks.** (a) Mark no place as without a wall (the cost rule and the branch ignored): check 1 fails on both
   pictures. (b) Draw no marks on a page with no wall: check 2 fails. (c) Always use the dark ink: check 3 fails.
   Restore each and say what failed.
7. **The look.** One sheet, before and after: the whole draft at 0.75 and 1 over the forest picture, the moss and the
   room. Put it in `docs/reports/FX-71/` (a .jpg under 400,000 bytes) and say in the report what you see, and whether the
   marks can be made out at 640 by 360 (strokes are about a pixel wide there).

## Bounds

`web/effects/projections.js`, `web/tests/projections.test.mjs`, the row of `projections` in `docs/TESTS.md`, the lines on
projections in `web/README.md` and `web/prototypes.json` if its text says how a page is drawn, and the report. Nothing
else. Run `npm test` for `projections.test.mjs` and the quick Python tests before each commit, push to `fx-71`, and read
the CI run on your head.
