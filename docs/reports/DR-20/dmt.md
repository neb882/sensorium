# DR-20: a fresh look at the DMT draft

2026-12-26, branch `dr-20-dmt`. The order is `docs/work-orders/DR-20-a-fresh-look-at-dmt-and-ketamine.md`. Nothing on the page, in the
drafts or in the tests is changed. What is said of the pictures is one agent's eye. It is no evidence that anything here is
like the real experience, and every figure in the draft stays "guessed".

Four findings, worst first:

1. In 19 of 32 versions the top goes blank for a third of a second as one place changes to the next: a bare cream sheet, or black.
2. The come-down, the last third of the course, is the dullest part of it and nearly the same in every version.
3. From about second 6 to second 20 the visitor's own picture leaves no trace. Two scenes give the same frame.
4. Where the whole view opens at once, the slider does little between 0.65 and 0.8.

Findings 1 and 2 were tried. Both trials did what they were meant to. A fifth candidate was dropped: the pale versions 3 and 4 look weak
with the blinks off at seconds 8 and 15, but in the draft as it is their somebody stands out clearly.

## What was drawn

All with `docs/work-orders/DR-19/look.mjs` and `CHROMIUM_HEADLESS_SHELL=playwright`, whole courses unless said, 640 by 360, `--fps 4 --between 2`
for stills and `--fps 12 --between 2` for runs. "Blinks off" is a copy of the draft with `closed` of `blinks` at `[[0, 0]]`.

| What | Level | Versions | Scenes | Seconds | Blinks |
|---|---|---|---|---|---|
| Versions | 1 | 0 to 11 | hillside, room | 3, 8, 15, 22, 27 | off |
| Levels | 0.3, 0.6, 0.7, 0.85, 0.95 (1 is in the row above) | 0 to 2 | hillside, room | 15 | off |
| The order's question | 0.5 to 1 by 0.05 | 1 | hillside | 15 | off |
| Other scenes | 0.95, 1 | 0, 1 | street, living room, the dim room | 8, 15, 22 | off |
| Eyes shut by the button (`--shut 14`) | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 | as it is |
| Motion, `--run 6` | 0.95, 1 | 0, 1 | `play:hillside` | 12 to 18 | as it is |
| The top, `--run 10` | 1 | 16 | `play:hillside` | 10 to 20 | as it is, and off |
| Large | 0.95, 1 | 0 | hillside at 1280 by 720, room at 390 by 844 | 15 | off |
| For the findings, as it is | 1; 0.65 and 0.8 | 1, 3, 4, 8, 9; 1, 4 | hillside (version 1 also the room) | 11 to 19 | as it is |

- The dim room is `room.png` of `tools/scenes.py --width 960`, at 0.12 of its linear light.
- No frame was drawn at 960: no finding rests on fine detail.
- The strips of trial 1, the row at second 13 in finding 4 and the tests of causes in findings 3 and 4 used `--fresh 1`.
- Most stills were looked at two or three to a row at 60 to 100 percent of their size. The runs were looked at as every second to every sixth frame.

**Against the page's own save.** `tools/page_clip.mjs --rise 10 --fall 10 --input-crf 0 --frames DIR` drew the course of the still hillside at 4
frames a second, version 0, level 1. At 8, 15 and 22 seconds its frames are the tool's: the mean difference is 20.5, 22.3 and 7.7 levels of 255, and
59 to 70, 61 to 69 and 12 to 17 against the frames up to half a second before and after. What is left was not looked into. The clip's input is coded as video
and this draft has a fine grain, which are the likely reasons.

## Findings

### 1. The top goes blank between two places

- **Seen.** The place fades into one flat cream colour from edge to edge, or into black, with nothing in it. Then another place fades in. A stranger
  would think that the video had dropped out.
- **Where.** In the draft as it is: version 0 at 0.95 and at 1, `play:hillside`, 16.33 to 16.5 s, three frames of twelve a second with one value in every pixel (`dmt/blank.jpg`).
  Version 8 at 1, hillside, 14.9 to 15.2 s (`dmt/blank-v8.jpg`). Version 16 at 1, `play:hillside`, twice in ten seconds: from 10.5 and from 14.75 s.
- **How often.** `dmt/changes.mjs` reads the changes of all 32 versions from `placeAt`. 29 changes in 19 versions are of this kind, 17 cream and 12 black, each whole for
  about 0.35 of its 1.2 seconds. Ten versions have two. The other 22 changes are dissolves, with no blank. A spell of shut eyes does not hide it: the places
  behind the lids change at the same moment.
- **Cause.** `covered` in `web/effects/geometry.js` mixes the frame toward a flat colour, and `coverShape` holds it whole from 0.4 to 0.6 of the change. It is as
  FX-49 ordered it, so that the switch of place is hidden.
- **What is new.** It is a design and not a fault in the code, but the reference it is built to is not blank. There "the whole frame goes yellow and white for about a second, with the
  pods' dots still showing" (`docs/REFERENCES.md`, the longer Symmetric Vision replication, about second 94). Its one fall to black is the end of the top.
- **Worth doing.** Keep the drawing in sight through the change (trial 1).

### 2. The come-down is the dull third of the course

- **Seen.** After the black at second 20 the scene is back with a tint, a grain and faint ridges. By second 27 it is nearly the input. The dim room is close to
  black. The way up has beads, figures on the trunks and strong dyes at the same place in the climb; the way down has none.
- **Where.** Level 1, second 22: every version drawn on the hillside and the room, both levels on the street and the living room, and the dim room, blinks off; version 0 as it is.
  `dmt/come-down.jpg`. The versions differ in the tint alone.
- **By the numbers.** The strength of colour (the largest less the smallest of the three channels, in the mean, hillside, versions 0 to 7): 0.22 at second 3, 0.32 at 8, 0.36 at 15,
  0.15 at 22 and 0.08 at 27. The input has 0.09.
- **Cause.** `comedown.from` is 0.25: after the black the course goes on from 0.25 and not from the level set. `climbing-figures` begins at 0.27 and `colour-cells` at 0.46,
  so neither can ever be seen on the way down.
- **What is new.** The same reference has a come-down with a look of its own: the scene comes back "with small shards of pink and teal scattered over its leaves and
  stones", and they thin out over about 15 seconds. The owner asked for much more colour.
- **Worth doing.** Start the way down higher (trial 2). Shards of its own, thin and flat, would be nearer to the description than cells: new drawing, not tried.

### 3. The visitor's picture leaves no trace at the top

- **Seen.** The hillside and the room give the same frame: the same place, the same colours, the same marks. Whatever a visitor loads, the middle half of the course is the same film.
- **Where.** `dmt/your-picture.jpg`. Level 1, versions 0 to 6, hillside against room, blinks off: the likeness of the two frames (correlation over all pixels) is 0.91 to 0.98 at second 8 and 0.98
  to 0.99 at second 15, against 0.23 to 0.32 at second 3. As it is: version 1, second 13, both scenes.
- **Cause.** Two things, each shown by changing it, on versions 1 and 5. `colour-cells` stand before `geometry` in the list, so the picture `geometry` lays on its walls is already cells of every colour. And `painted`
  is 0.35 at 1. With `painted` at 1 the likeness at second 8 is 0.90 and 0.86; with the cells off, 0.86 and 0.85; with both, 0.68 and 0.52. Even then no thing of the scene can be
  made out, only its light and its tint. The ringed walls of FX-103 read the scene's coarse light alone.
- **What is new.** FX-103 says that the scene is a tint there. It does not say that the tint has all but gone. The draft's own text on the page promises "a space of nested forms with the scene's own picture on its
  walls".
- **Worth doing.** Either change that sentence, or let some of the walls carry the picture as it was before the cells: `geometry` would read `source` for the pods and panes that are not ringed. A
  place made of one's own room would also set one visitor's top apart from another's. Which of the two is for the owner to say. The references have the scene gone at the top.

### 4. The slider does little from 0.65 to 0.8

- **Seen.** The same place in much the same colours at 0.65, 0.7, 0.75 and 0.8. Then at 0.85 it takes other colours at once.
- **Where.** `dmt/same-stretch.jpg` and `dmt/question.jpg`. Version 1, hillside, second 15, blinks off, the mean difference between one level and the next, of 255:

  | 0.6 to 0.65 | to 0.7 | to 0.75 | to 0.8 | to 0.85 | to 0.9 | to 0.95 | to 1 |
  |---|---|---|---|---|---|---|---|
  | 68.6 | 10.7 | 10.9 | 9.8 | 38.7 | 16.8 | 36.9 | 49.0 |

  Versions 4, 6 and 10 at second 13 move by 6 to 10 from 0.65 to 0.7 and by 12 to 19 from there to 0.8. As it is: versions 1 and 4, second 13, 0.65 and 0.8.
- **How often.** The twelve versions of 32 in which the whole view opens at once (1, 4, 6, 9, 10, 13, 18, 22, 23, 26, 27, 29). In the others a round opening grows over this
  stretch. The draft opens at 0.95, so only a visitor who drags the slider down meets it. That is why it is last.
- **Cause.** The place is whole from 0.625 there (`iris` 1), and the version's own world of colour comes in only between 0.8 and 0.84 (`places`). With `places` at 1, version 1 at 0.7 moves by 28.5
  and takes the magenta that its world has. With `painted` at 0.47 it moves by 20.3. With `restyle` at 1.67 it stays the same to the eye.
- **Worth doing.** For those twelve, let the world's colours come in from 0.65 to 0.8 and not in one step. `places` cannot be raised for that as it stands: it also starts the changes of place.

## The order's question: is there a level where the scene is gone and the next thing has not come?

**Yes: from about 0.57 to 0.62, seen at 0.6.** `dmt/question.jpg` (version 1, hillside, second 15, blinks off).

- At 0.5 the hill, the trunks and the sky are all there. At 0.55 cells cover most of it and the hill is a darker area.
- At 0.6 there are cells from edge to edge and a faint pale net. The hill is a change of brightness and nothing more. No place has come.
- At 0.65 the place is there, whole.

What stands between is not empty: it is a field of small bright cells, which is what `colour-cells` was built to (the reference's scene that is "only its coarse light"). But it looks much the same in
versions 0, 1 and 2 and over both scenes (`dmt/six-tenths.jpg`); only version 0's streaks tell it from the others. In the default course at 1 the climb passes from 0.57 to 0.62 between seconds 4.1 and 5.0,
so there it is a passage of a second. Held by the slider at 0.6, it is all there is. It is not counted as a finding, since it is built to a reference.

## Trial 1: the drawing stays in sight as the place changes

`dmt/trial-1.diff`. Under a cover the two places are mixed as in a dissolve, over the middle half of the change. A flare turns what is drawn into yellow and white; a fall to black
leaves only its brightest lines, dim. The length and the moments are as they were.

- **After.** The blank is gone in every version drawn: 8 and 11 (cream), 2, 10 and 0 (black), 3 (black, at second 10). `dmt/trial-1.jpg` has four of them, twelve frames a second, beside today;
  `dmt/trial-1-large.jpg` one frame of each, larger. In version 0 as it is, 12 to 18 s, no frame is blank now, and every frame outside the change (0 to 45 and 61 to 72) is the same to the bit.
- **Worse.** For three or four frames in the middle two places lie over one another and neither can be read. The black change is less of a rest for the eye. The yellow is deeper than the old cream and more of a poster. In version 10 the
  lines at the middle are very dim.
- **A first try** laid a veil of the old colours at 0.7 and 0.85 over the mix. It was khaki and washed out.
- **To land it.** Tests that hold today's flat field have to change with it, since it was ordered in FX-49 (see "Tests" below). The sound takes its dip from the same `cover` in `placeFactor` (`web/lib/sound/render.js`), and would take a
  dissolve's path instead: it was not listened to, and needs its own condition or a look.

## Trial 2: the way down starts at 0.5

`dmt/trial-2.diff`: `comedown.from` 0.5, for 0.25. One value.

- **After.** The scene comes back with beads of every colour over it. They thin out by second 23. Figures stand on the trunks, the curtain and the window frame until about 25. `dmt/trial-2-hillside.jpg` and
  `dmt/trial-2-room.jpg` (versions 0 and 3), and the dim room and the street in `dmt/come-down.jpg`. The dim room can be seen again at second 22. The versions differ in where the beads lie.
- **By the numbers.** The strength of colour over those four courses: 0.23 for 0.16 at 21.4 s, 0.24 for 0.18 at 22, 0.25 for 0.19 at 23, and about the same from 24 on.
- **Worse.** The way down looks like the way up played backwards. The street at second 22 is covered so thickly that the return of the scene is less of a relief. After second 25 little is
  different, so the last five seconds stay plain. The black at 20 to 21 s is as it was.
- **Not tried.** A slower fall, so that the beads last as long as the reference's; and what the sound does with it, since it follows the same value (`courseHeard`).

## Tests

Run on a copy of the repository with each diff applied, nowhere else.

- **Trial 1:** four tests fail, one in each file, and each holds today's flat field or the lack of a mix under it: 15 of `geometry.test.mjs`, 5 of `geometry-worlds.test.mjs` ("a flare or black change is
  still one"), 26 of `draft-dmt.test.mjs` and the one named "16. visitOf" of `geometry-being.test.mjs`. The other 89 of those files pass. `visitOf` may need a change too: it counts somebody's time from the middle of the cover.
- **Trial 2:** `tests/test_profile.py` and `come-down.test.mjs` pass whole. The other tests that read the draft were not run on it.

## Cost and flashes

Milliseconds a frame in the middle, in software, two runs in turn with nothing else drawing, 640 by 360, `--fps 12 --fresh 1`:

| | Before | After |
|---|---|---|
| Trial 1, version 8, the frames up to 15.2 s, half of them within the change | 1371, 1433 | 1720, 1709 |
| Trial 2, version 0, the second up to 22 s | 577, 578 | 700, 698 |

Trial 1 costs a second drawing of the space for 0.6 seconds a change, as a dissolve does today for longer. Trial 2 costs what the same level costs on the way up.

The most flashes that a quarter of a window makes in a second (`uv run sensorium flash DIR --fps 12`), the draft as it is:

| Run | Before | After |
|---|---|---|
| 0.95, version 0 and version 1, 12 to 18 s | 4.0, 4.0 | |
| 1, version 0, 12 to 18 s (trial 1) | 4.0 | 4.0 |
| 1, version 1, 12 to 18 s | 4.0 | |
| 1, version 11, 12 to 18 s, 384 wide (trial 1) | 3.5 | 3.5 |
| 1, version 16, 10 to 20 s | 3.5 | |
| 1, version 0, 21 to 27 s (trial 2) | 0.5 | 1.0 |

All but the last are over the limit of 3, before and after: these clips flash.

## What is good

In `dmt/good.jpg`, in reading order:

- **Somebody.** Made of the place's own beads and scales, with eyes that look aside and then at the viewer. It reads as somebody within a second (version 7, second 15; version 0 at 0.95 as it is, second 18; version 4 as it is,
  second 13). Version 16 has two, one after the other. It is the best thing in the draft.
- **Depth and parts within parts.** Arches, rosettes and pods hold smaller ones down to a few pixels (version 2, second 8; versions 11 and 5, second 15).
- **Versions differ.** No two of the twelve could be taken for one another at the top, in shape or in colour.
- **The motion.** In the runs the flight turns and tips, and the colours change whole while the shapes go on. In the frames looked at nothing pops but the blanks of finding 1.
- **The way up.** Second 3 has the scene, its dyes, the figures and the first beads at once, and is still a hillside or a room.

## What else was seen

- With the eyes shut by the button from 14, version 0 is yellow for most of the top, which is known.
- The large frames and the upright one hold up: the detail is there at 1280 by 720, and the upright frame is a cut of the same place with nothing stretched.
- At second 15 version 0 at 0.95 is a pale pink and brown, and at 1 a strong yellow and violet.

## Not seen

A graphics card, a phone in the hand, a camera, and any clip with its sound. All of it was drawn in software. The motion was looked at as frames in a row at 12 a second, not played. Nobody has rated any of this.
