# FX-96: at its top, ketamine has a second place: an endless dark the viewer floats in

> **Status 2026-12-24:** read against the code and mended from what the reader ran. Started.

**Branch:** `fx-96`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours.

## Decides

Near the top of the slider every version of the ketamine draft is the same hall (`receding`): the scene far off at the end of a stone passage. Each visit starts on a new version, so a visitor should be able to meet another place.

What the sources say of it, in our words:

- The Effect Index, [visual disconnection](https://effectindex.com/effects/visual-disconnection), and PsychonautWiki's page of the same name describe the far end of this effect as a vast, almost empty dark chamber that seems to have no end. It is black, now and then with large slow clouds
  of dim colour. The viewer floats through it without weight, at changing speed, direction and tilt. In it stand or pass enormous shapes (pillars, blocks, wheels, monuments), at the lower level half transparent and out of focus, coming slowly into view. Described; nobody has rated it.
- Video 3 (`docs/REFERENCES.md`, "the tunnel") is another place again, a soft grey corridor with fog in its middle. It is not this order: it is a corridor once more, and would not be told from the hall at a glance.
- Behind closed eyes the draft already has carved stone in the dark (`corridor`). This order is the open eyes: the scene is still there, far away, and is what lights the place.

## Files

May touch: `web/effects/adrift.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/profiles/ketamine-draft.json`, `web/tests/adrift.test.mjs` (new), `web/tests/seeing.test.mjs` (its list), `web/tests/sound.test.mjs` (one line: `choices` left out), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/page/versions.md` and `docs/PROFILES.md` where they list the drafts' choices and spreads, `README.md` (the prototypes' names and count, and ketamine's row), `docs/reports/FX-96.md` and its folder.

May not touch: `receding`, `corridor`, any other effect or profile, the ketamine draft's sound, anything under `sensorium/`.

## Do

1. **`adrift`, a page prototype** (`index` as `receding` has it), the first prototype, before `apparitions`, in both `web/effects/index.js` and `web/prototypes.json`: `ui.test.mjs` holds the two to one order. `distance` (0 to 1, the strength): how far off the scene is. At 0 the input's own bytes. Beside it: `drift` (how far the view floats and tilts; the periods are fixed, so that a moving slider never makes the clock jump), `clouds` (how strong the dim colour is), `shapes` (how strong the great shapes are), `soft` (how wide the scene's edge dissolves).
2. **The scene goes away.** From 0 to about 0.35 the dark comes in from the frame's edges, softly and unevenly, over the scene at its full size, as sight narrows. From there the scene grows smaller, to about 0.25 of its size at 1, and hangs in the dark a little off the middle. It turns slowly in depth and in the frame, as a thing does that one floats away from: up to 25 degrees in depth and 15 in the frame at `drift` 1, each on
   its own slow period of 20 seconds or more, with no period a multiple of another. Its edge dissolves into the dark over a good part of its size. It must not read as a television in a dark room: no straight edge, no corner, no frame, no reflection on a floor.
3. **The dark around it.** Nearly black (below 0.02 of linear light where there is nothing). Clouds: very large, soft, slow, in two or three dim hues of the version's own, never above about 0.05 of linear light. No stars, no grain that reads as stars.
4. **Great shapes.** Two to four at a time out of a small set (a pillar, a leaning slab, a ring seen from the side, a stair of blocks), each several times the size of the scene as drawn, near and far, out of focus and half transparent, seen mostly as a darker or fainter side against the clouds and lit on the edge that faces the scene, by the scene's own light. They pass slowly as the view floats, some before the scene. Each fades in and out through the dark over at least 4 seconds, and no two begin within 3 seconds of each other.
   Draw them by distance fields in the frame's own pass, not as models.
5. **The motion** is a float, not a flight: speeds that swell and fade over 10 to 30 seconds. Nothing bounces, snaps or starts over at the end of a period. The clock alone moves it: the same second gives the same bytes, in any order.
6. **The draft.** `adrift` stands directly after `receding` in the open list, with `distance` 0 throughout. A choice, named `place`: `hall` (share 0.5, first, sets nothing) and `adrift` (share 0.5), which sets `receding`'s `distance` to 0 and `adrift`'s to `[[0, 0], [0.15, 0], [0.5, 0.35], [0.75, 0.72], [1, 0.9]]`, with no waves and no spread. That keeps the scene near the size it has in the hall: about 0.57 against 0.55 at 0.75, and 0.37 against 0.34 at 1.
   Haze, slices and the rest act on the scene before `adrift` takes it, so the dark stays clean; only the held frames and the blinks come after. Report how the hazed, sliced scene looks in it; change no other entry. Reword the draft's `about` so that it is true of both places, and keep "fitted to measurements of one of them", which a test reads.

## Done when

- At 0.75 and 1, version 0 (the hall) draws what it drew before, apart from what a moved seed changes in the entries after it (the held frames and the blinks). A sheet of versions 0 to 5 at 0.5, 0.75 and 1, on the room and the hillside: the two places are told apart at a glance, and the scene can be recognised in every frame at 1.
- Over 60 seconds, `adrift` alone at `distance` 0.9 and 1 with the draft's `drift`, on a still picture at 12 frames a second: no step between frames is more than twice the median of the ten steps on each side of it, the scene never leaves the frame wholly, its centre stays within 0.2 of the height of the middle, and nothing repeats that an eye would notice.
- `distance` 0 is the input byte for byte; frames asked for in any order are the same; portrait, square, 4 to 1 and one pixel draw without an error.
- Time at 640 by 360 in software, against `receding`'s on the same frame: no more than 1.5 times it (it took about 40 ms here). `count_reads` and `sweep` draw the draft as written, which is the hall: write the draft with the option's `set` applied and no `choices` to `out/adrift.json` and give them that path too.
- `node tools/sweep.mjs ketamine-draft` looked at, and the same on `out/adrift.json`: no step is weaker than the one below it by more than the sweep allows. The flash count of ten seconds at 1 (`tools/page_clip.mjs --version 2` takes `adrift`).
- A test for each of: the choice by version; the darkness where nothing is; the scene's size and tilt; shapes that move and fade in and out as step 4 says; the bytes. Each is shown to fail with its code broken, the drawn picture and not only the figures behind it.
- `node --test` on `adrift`, `receding`, `ui`, `version`, `versions`, `prototype`, `prepare` and `seeing` in `web/tests/`; the quick Python tests in `CLAUDE.md`, "Checks", with `tests/test_document_words.py` and `tests/test_draft_bars.py`. CI on the branch's head, read. Merge the session branch before the last push and count the prototypes again: other branches add some.

## Report

The form in `.claude/agents/sn-builder.md`, with the sheet, a strip of twelve frames two seconds apart at 1, one frame at 1280 by 720 at 0.75 and one at 1, and what still looks wrong to you.
