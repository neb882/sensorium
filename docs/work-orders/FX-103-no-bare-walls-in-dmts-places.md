# FX-103: no bare walls in DMT's places

> **Status 2026-12-26:** built in three rounds and merged. `docs/reports/FX-103.md` has what it measured.

**Branch:** `fx-103`, from `ccr-3336c323-o8d9o0`, which has FX-102 in it. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

## Decides

A place at the top of DMT is jewelled down to the pixel in one part of the frame, and in the next part it is a wide wall with nothing on it but a few stripes.
The walls are where the folds of the surface happen to stay wide. They come as near as the jewelled parts, so for a second or two a third or a half of the frame is one flat sheet.

Versions 0 to 31 were drawn on the hillside at 960 by 540, as the page draws them, at four moments each and at 0.7, 0.85, 0.95 and 1. Every sheet was looked at. What is weakest, worst first:

1. **Bare walls.** At 0.95 a quarter or more of the picture has no detail in 16 of 123 frames. Version 9 at second 19 has 64 parts in 100 bare, version 17 at second 8 has 49, version 23 at second 8 has 42, version 19 at second 12 has 39. The kinds of place that have them are the passage, the plain, the star, the flower and the hall. At 0.85 it is 30 of 123, and at 1 it is 11 of 96.
2. **One colour for the whole frame.** At 0.85 the gold world is yellow from edge to edge (versions 0, 12, 16, 22 and 31). Version 16 is so from second 9 to 13. The look's own colours come in from a `restyle` of 1.7, and 0.85 is 1.72.
3. **Hard lines that belong to nothing.** The level line on the pale wall of version 9 at second 4 is one of many.
4. **Lavender bands.** Version 15 at second 25, at level 1.
5. **A flat panel where the way ends,** in the hall, the plain and the passage. It is haze.

After this order a wide wall carries rings within rings, as deep as the rest, in more than one colour. They swell and slide. As the wall comes nearer, smaller rings come in on it. The gold world has its garnet and violet at 0.85 too. The line and the bands are gone.
[The owner's words: "a lot more fractal, moving and disorienting", with much more colour. In the second Symmetric Vision replication, seconds 58 to 94, every pod is filled with a pattern of its own and edged by thin bright lines (`docs/REFERENCES.md`).]

**A trial was built and looked at.** It is `docs/work-orders/FX-103/trial.diff`, 120 lines in and 8 out, all of it in `web/lib/fractal-space.js`. Apply it with `git apply docs/work-orders/FX-103/trial.diff`. Beside it are `draw.mjs`, which draws the frames as the page does, `figures.py`, which takes the figures, and `walls.test.mjs`, a page test of four checks that pass on the trial. Every figure under "Done when" is from them.
Take the folder out of the repository in your last commit. This order holds without it.

The verdict on it, by the planner's eye alone: side by side, the weak third of the frames is as rich as the best third was. Nobody has rated it.
It was made on FX-102's last commit. On the session branch of 2026-12-25 (3ff0494) it applies, and 12 of today's frames drawn there are the same picture as before.

### The causes, found

- **The line in version 9.** The scene is laid on a wall as `sceneAt(0.5 * q.xz + 0.5)`, where `q` runs from -1 to 1 across a cell. At the edge between two cells one side reads the left edge of the visitor's picture and the other the right edge. So the picture is cut there. With `painted` at 0 the line is gone. With a lookup that meets itself at the edge it is gone too. On a wall that stands the other way `q.xz` also smears the picture into stripes.
  The level half lines in the petals of version 16 at second 11 are the same fault. FX-102 took them for creases. [Real creases stay, where one side of a petal is lit and the other is not: version 4 at second 16.]
- **The bands in version 15.** A fold's bright edge is a share of its cell. When the view is close to a wall, the edge of one large cell is a third of the frame wide.

### How it is made, and why so

- **`walled` says how much of a bare wall this is:** 1 where the finest fold is still wide in pixels, 0 where it is fine. The jewelled parts keep their drawing, and the two melt into each other.
- **`gemsAt` lays the rings:** five folds of a circle turned inside out, in tiles of 90 to 180 pixels of 450 rows. A tile half as wide comes in softly as the wall nears, so it never runs out of detail and never pops.
- **The rings stand out of the wall.** The light is worked out as if they did. The surface itself does not move, so nothing comes nearer to the view and the march costs what it did.
- **The rings take the place of the fold's own figures** (`trap`, `pods`, the edge). So all four drawings of a look draw them with no code of their own.
- **The scene is laid on in small mirrored copies,** and keeps its hue.
- **A bright wall keeps its hue** and does not go white (`GEM_RICH` and the shoulder after it).
- **An edge is at most 5 pixels of 450 rows wide** (`EDGE_PX`).
- **The way ends in rings about its far point** in place of the flat haze, 3 to 8 of them round, by the seed.
- **The gold world has its look's colours whole at a `restyle` of 1.7,** from 1 on (`GOLD_FROM`). The other drawings still come in from 1.7 to 2.5. [The same for every world was tried. Greens and violets went grey at 0.85, and it was taken out.]
- **Somebody at the top keeps the old drawing.** `walled` is 0 on the being and it reads the scene as it did. In the gold world at 0.85 it takes the look's colours with the place round it.

Tried and left out: rings as squares, flowers and stars by the seed. At full size they are hardly told from round ones.

## Files

May touch:

- `web/lib/fractal-space.js`
- new `web/tests/geometry-walls.test.mjs`; `web/tests/geometry-space.test.mjs`, only the tests step 3 names; `tools/ci_seconds.json`, only the new file
- `web/effects/geometry.js`, only the text of `restyle`: the gold world now takes its colours from 1, the other worlds from 1.7 to 2.5. Whatever file a tool writes from that text
- `docs/EFFECTS.md` (the `geometry` entry), `docs/page/prototypes.md` (its row), `docs/reports/FX-103.md` and its folder
- `docs/work-orders/FX-103/`, to take it out

May not touch: `web/lib/being.js`; anything else in `web/effects/geometry.js`; which place a stay shows, the course and the flight; `FAMILIES`, `SKINS`, `SPACE_COLOURS`, `LOOK_PALETTES`, `spaceLookOf`; `web/tests/fractal-space-before.mjs`; the DMT draft and every other draft; the blinks; the sound; the flash code; the Python; `web/app.js`; `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

1. **Draw today's sheets first,** before a line is changed (`draw.mjs`, the commands are below). Look at them.
2. **The walls.** Apply the trial, or write it anew from the list above. Read the whole of `paintedBy` and `main` in the shader first. Draw the sheets again and look at them beside today's.
3. **The tests.**
   - `walls.test.mjs` becomes `web/tests/geometry-walls.test.mjs`. Over six moments of each kind of place it holds that every ray ends where it ended before, to the bit; that the share of the picture that is bare is under half of what it was; and that the scene is cut at the edge of a cell in under a quarter of the places it was. It holds too that the gold world at a `restyle` of 1.72 has more hues than it had. Add one for the width of an edge: version 15 at second 25, at level 1, is bare in under 2 parts in 100 (11 today, 0 in the trial, 9 with the width taken out). Add one for the way's end, which no check of the trial's holds: the light and dark inside a disc about the far point (`uFar`), in the hall, the passage and the plain, against the module as it was.
   - Test 23 of `geometry-space.test.mjs` says that up to 1.7 the space is what it was before FX-98, to the byte. It cannot hold any more. Keep its first half, the uniforms, with `uGems` taken out beside the accents and with the gold world held up to 1. Take its second half out: the new file holds the forms instead. Say so in its name and in the comment at the top.
   - The check before it, "a change of look: none up to restyle 1.7", and test 25, "the accents come in evenly from restyle 1.7 to 2.5", hold for the four other worlds as they stand. In the gold world nothing changes up to 1, and the colours are whole at 1.7. Its drawings still wait for 1.7.
   - Test 24, the scene's own hue on the walls, passes on the trial at its own bars. Do not lower them.
   - Break the code once for each new test: the old lookup put back, `walled` at 0, the width of the edge taken out, the gold world's `tint` set back to `far`, the rings at the way's end taken out. [All but the last were tried on the trial, and each fails its own test. `GOLD_FROM` at 1.7 fails nothing: it divides by nothing and gives the whole colours.]
4. **Mend what the trial leaves.** Look at 1280 by 720, one frame at a time, and stop when an hour is gone:
   - **The rings at the way's end are soft and much alike** in the hall, the passage and the plain (versions 13, 18, 28 and 31 at second 8 or 12). They want sharp edges, and more that differs between versions.
   - **At a flat angle the rings are drawn out into streaks** (version 1 at second 12, version 8 at second 8). Streaks that lead to the way's end are good. A smear is not.
   - **Version 9 at second 19** is still the palest frame.
   - **Version 4 at second 16** is the barest frame left, at 28 parts in 100: dark petals with a pale half.
   - **The rings of a near wall read as spots on a hide** in version 15 at second 12, at 0.85. A second size inside each would help. (Guessed, not tried.)
   - The coarse picture of two versions is a little more alike than today (the row on likeness), as every wall now has light and dark on it. Do not trade detail for it.
5. **Documents and report.**

If time is left, stop. The opening at 0.7 is an order of its own.

## What would be wrong

A pattern that lies on the picture and not on the wall: it must turn, near and darken with the wall. Glitter: rings finer than a pixel. A wall that pops from one size of ring to the next. Grey: more detail with less colour. White walls. One pattern in every version. A change to the caverns, the portals, the roses and the eyes, which were already good, that is more than the filling of their blank pods. A being that looks other than it did.

## Done when

Each check was tried on the trial. Everything is drawn in software. The frames are on the hillside, with the page's course: up 10 seconds, the top 10, down 10.

| Check | Today | The trial | The bar |
|---|---|---|---|
| Bare: blocks with no detail in light and dark, over versions 0 to 31 at seconds 8, 12, 16 and 19, at 0.95 (123 frames): the mean, the frames over a quarter | 0.116, 16 | 0.022, 1 | 0.03, 1 |
| The same at 0.85 | 0.161, 30 | 0.044, 1 | 0.05, 1 |
| The same at 1, seconds 8, 12 and 19 (96 frames) | 0.109, 11 | 0.017, 0 | 0.03, 0 |
| The same at 0.7, seconds 14 and 19 (64 frames) | 0.147, 9 | 0.091, 1 | 0.1, 1 |
| The 41 frames that are barest today at 0.95, in the mean: the same 41 after | 0.268 | 0.043 | 0.06 |
| The eleven barest versions at 0.95 (9, 17, 23, 19, 18, 28, 3, 1, 11, 5, 13), in the mean of each one's frames | 0.221 | 0.037 | 0.045 (the best eleven versions have 0.030 today) |
| Hues, of 12: frames with fewer than 3.5, at 0.95 and at 0.85 | 28 and 32 of 123 | 15 and 17 | 18 and 20 |
| Hues of version 16 at 0.85, at seconds 9, 11 and 13 | 2.0, 1.6, 2.5 | 4.1, 5.3, 6.6 | 3.5 in each |
| Strength of colour (chroma), the mean at 0.95, 0.85 and 1 | 0.264, 0.335, 0.290 | 0.272, 0.314, 0.290 | 0.26, 0.31, 0.28 |
| Likeness: how far a frame is from the likest one of another version, the median at 0.95 and the least | 20.9, 12.0 | 19.2, 12.8 | 19, 12 |
| Bare, version 9 at second 4 at 0.95 and version 15 at second 25 at 1, no course | 0.51, 0.11 | 0.01, 0.00 | 0.05, 0.02. No line, no bands, by eye |
| `geometry-walls`, 1: rays that end elsewhere than before | | 0 of 3.1 million | 0 |
| 2: bare, over nine kinds of place by six moments | 0.158, 17 of 54 over a quarter | 0.044, 0 | half of today's |
| 3: neighbouring pixels on one wall, with the edge of a cell between them, that step by over 0.3 under a scene that is a ramp | 72 in 100 | 14 in 100 | a quarter of today's |
| 4: hues of the gold world at a `restyle` of 1.72, the median of 36 places | 1.5 | 4.0 | 1.5 times today's |
| Most flashes in a second at 0.95, the top's 10 seconds at 24 frames a second and 320 by 180, versions 0 and 16 | 6.5, 4.5 | 6.0, 4.5 | none: counted, and sent with the clip |
| The same at 0.85 | 6.0, 3.5 | 6.0, 5.0 | none, the same. The gold world now changes its colours with each look at this level too |
| Milliseconds for the space alone, 800 by 450, the least of several, nine kinds of place | 659 to 695 | 1.02, 1.03 and 1.06 times today's in three runs. The passage 1.15 in one of them and 0.99 in another | 1.1 times in the mean |
| Texture reads a pixel (`cost.test.mjs`) | 577.2 | 579.8 | its own, 634 |
| Intensity 0 (versions 0 and 1) and 0.6 (versions 0 to 3), through the whole draft | | the same bytes as today | the same bytes |
| Behind closed eyes, versions 1, 4, 9, 16 and 23 at level 1 | large smooth blades and pods | the same forms, ringed | looked at |

**What must not change.** 44 frames were already good at 0.95, bare in 2 parts in 100 or fewer:

- second 8: versions 0, 10, 14, 21, 22, 25, 26, 27, 29, 30
- second 12: versions 7, 8, 10, 14, 20, 21, 22, 24, 25, 26, 27, 30
- second 16: versions 0, 5, 6, 15, 22, 25, 26, 30
- second 19: versions 1, 3, 4, 6, 11, 12, 13, 14, 15, 19, 22, 25, 28, 29

Their forms are held to the bit by the first new test. What may change in them is colour, and the filling of blank pods. In the trial they stay at 0.06 bare or under and keep their strength of colour (0.243 today, 0.241). They move by 19 units of Lab in the mean of their pixels, and all but one by 29 at most. The one is version 5 at second 16, by 52: its nested hexagons had plain faces, and now they are ringed. Put the 44 side by side on sheets, and say of each whether it lost anything.
Somebody at the top is somebody as before: `geometry-being` passes with no test changed, and the frames with somebody in them look the same but for the gold world's colours.

**The figures** are `figures.py`'s, and its header says how each is taken. The frames of versions 2, 7, 11, 14 and 21 at second 16 are left out. A change of place covers them.

```sh
node docs/work-orders/FX-103/draw.mjs out/now-95 --level 0.95 --seconds 8,12,16,19      # 128 frames, about 7 minutes in software
uv run python docs/work-orders/FX-103/figures.py out/before-95 out/now-95
node docs/work-orders/FX-103/draw.mjs out/flash-0 --level 0.95 --seconds 10 --count 240 --versions 0 --width 320      # then the same for 16
uv run sensorium flash out/flash-0 --fps 24
```

**Sheets, looked at and committed** under `docs/reports/FX-103/`, each a JPEG under 400,000 bytes:

- versions 0 to 31 at second 12, before and after, at 0.95, and the same at 0.85
- the twelve barest frames before, each beside itself after
- the frames that must not change, each beside itself
- version 9 at second 4 and version 15 at second 25 with no course (`--plain`), before and after
- version 16 at 0.85 at seconds 9, 11 and 13, before and after
- a wall that comes nearer, every 0.2 seconds for three seconds, so that the smaller rings are seen to come in with no pop
- four frames at 1280 by 720, and two at 390 by 844 (`--width 390 --height 844`)

Say of each sheet what you would change.

**Tests:** `node --test` on `geometry-walls`, `geometry-space`, `geometry-being`, `geometry`, `geometry-worlds`, `geometry-forms`, `cost`, `draft-dmt`, `closed-eyes`, `press-lids`, `one-course`, `version` and `opens`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.
On the trial `geometry-being` (22), `geometry-worlds` (17) and `draft-dmt` (35) pass with no test changed, and so do 39 of the 42 checks of `geometry-space`. The three that fail are the ones step 3 names. On the session branch with the trial in it `geometry` (20), `geometry-forms` (7), `cost` (3), `opens` (14), `closed-eyes` (24), `press-lids` (14), `one-course` (5) and `version` (12) pass with no test changed. No Python test was run.

No graphics card was tried. Where the worker on the owner's computer is free, the milliseconds of the space alone with it and without are worth a line.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/FX-103.md` with the table above filled for what you land. Give the flash counts as they are, version 16 at 0.85 among them. [The owner's word is no further work on flashing. The count goes with the clip.] Say plainly which frames are still weak.
