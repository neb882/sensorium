# DR-19: a fresh look at the psilocybin draft

Drawn on 2026-12-25 from the draft at f5b377c, by the page's own code, in software. Every value named here is guessed: nobody has
rated it. What is said of a frame is what is seen in it. None of it says that a frame is like the real thing.

A frame is named by its version, second, level and scene. `docs/work-orders/DR-19/look.mjs` draws it again with
`--profile psilocybin-draft --versions V --seconds S --levels L --scenes SCENE --fresh 1 --fps 4`. Eyes shut is `--shut 14` besides.
A frame with an effect taken out is drawn from the copy that `psilocybin/vary.py` writes.

## What was drawn

| What | Level | Versions | Scenes | Seconds | How |
|---|---|---|---|---|---|
| Versions | 1 | 0 to 7 | hillside, room | 3, 8, 15, 22, 27 | `--fresh 1 --fps 4` |
| Levels | 0.3, 0.5, 0.85, 1 | 0, 1 | hillside, room, moss | 15 | the same |
| Other scenes | 0.5, 1 | 0, 1 | street; the drawn room of `tools/scenes.py` at 0.1 of its linear light | 8, 15, 22 | the same |
| Eyes shut by the button at 14 | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 | whole course, `--fps 4 --between 2` |
| Motion | 1 | 0, 1 | `play:hillside` | 12 to 18 | `--run 6`, whole course |
| Large | 0.5, 1 | 0 | hillside at 1280 by 720; room at 390 by 844 | 15 | `--fresh 1 --fps 4` |

About 50 of these frames were looked at alone at full size. The rest were seen on sheets only: most of versions 4 to 7 with the
eyes open, the frames at 3 and 27 seconds after the first version, and most of the motion, which was gone through on a strip of
every frame and by the step from each frame to the next.

**The tool agrees with the page's save.** `tools/page_clip.mjs --rise 10 --fall 10 --frames` on 30 seconds of the still hillside
(640 by 360, 4 frames a second), beside the tool's whole course at the same size. At 8, 15 and 22 seconds the saved frame of that
same second is the nearest of its neighbours, 2.9, 2.6 and 3.6 levels off on average, and the frames a quarter of a second to
either side are 3.5 to 49 off. The rest is taken to be the clip's encoding and its scaling, which were not told apart. The blink
at 22 seconds is in both. No fault was found in the tool.

**Levels** (`levels.jpg`). 0.5 to 0.85 is a plain step: ridges, bent trunks. 0.85 to 1 is a smaller one: eyes open in the coils,
strokes grow longer. At 0.3 a still frame is hard to tell from the scene. The draft was made clear there on purpose (DR-15).

**Motion.** Nothing pops, swims or stops dead with the eyes open: the mean step between frames stays at 2.2 to 3.2 levels of 255 in
both versions until the lids move. The lids close in half a second, as two straight edges.

## Findings, worst first

### 1. The outer copies lay a grey smear over the frame, and dark things go pale

- **Seen.** Away from the middle the picture looks out of focus. The black trunk at the hillside's left turns grey or white, with a
  comb of faint copies beside it. The mirror's dark frame in the room is grey.
- **Where.** Hillside, level 1, 8 seconds, versions 0 to 7 (all eight). Room, 8 seconds, versions 0 to 3. At 0.5 it is faint.
- **Cause.** `stepped-copies`. At 1 its five copies take up to 0.45 of the light, and its clear middle is only 0.12 of the height. A
  copy of the sky lands on a thin dark thing. Taken out, the trunks are dark again and the edges sharp (`copies-off.jpg`). The coloured rims
  come from `chromatic-aberration`, and a white rim that is left comes from the relief (finding 3).
- **What is new in it.** The deliriant draft gave up a radial smear because it "read as a camera out of focus" (`dead_ends`). Here
  the clear middle was 0.33 until 2026-12-06, when it was cut so that copies reach the middle of a dim scene. The heavier
  top came after that.
- **Worth doing.** Trial 1.

### 2. Behind closed eyes many of the forms are stars and hexagons

- **Seen.** Rows of sharp six-pointed stars in cells with corners, or a net of straight hexagonal bars. The owner's word is that
  psilocybin is organic, round and earthy with the eyes open or closed, and that angles are LSD's.
- **Where.** Hillside, level 1, eyes shut: version 0 at 20 seconds, version 1 at 16 and 20 (stars), version 4 at 20 (bars). It also
  comes with a blink: version 4 at 15 seconds, version 0 at 22.
- **How often.** Of the 16 scenes that versions 0 to 7 show in the first 30 seconds, 8 have the cells, the bars, or vines with the cells
  behind them. Over 200 versions it is 223 of 400 (`sceneOf`, counted in script). The others are petals, which are round.
- **Cause.** `closed-forms`, the soft look. `softComb` measures a cell by a hexagon for 0.45 of its distance and swings its rings by
  0.16 six times round. The tiles' walls are the plain edges of a hexagon. With both rounded the stars and corners go.
- **Worth doing.** Trial 2.

### 3. The skyline tears into scraps with white rims

- **Seen.** Along the hill's top, bits of hill float loose in the sky, with a white or bright blue edge under them. Thin stems
  break off their feet. It looks like a bad cut-out. In the street the lamp post is swallowed whole.
- **Where.** Hillside, level 1, 15 seconds, versions 0 to 3 (`skyline.jpg`), and 8 seconds, versions 0 to 7. The motion clip has it too.
  Street, level 1, 15 seconds, version 0: the lamp post at the left. It stands at 0.5.
- **Cause.** `surface-relief`. Without it the skyline is whole, bushes and stems included. Without `melting` the scraps stay. The
  lamp post comes back without the relief, and does not without `stepped-copies`. From the code, the relief
  pulls the picture into strokes, and a stroke at the edge takes in sky and hill by turns.
- **Worth doing.** Let the relief fade over the last ridge before a sky, and leave out what has sky close on two sides. LSD's straight
  ridges already do the second (FX-92, "Trunks before the sky were beaded"). The round ridges do not. Not tried.

### 4. Small chips and pale bands stick to dark edges

- **Seen.** Pale squares, rings and wedges, about a trunk's width across, along the mirror's frame and the chair's back. Pale bands
  across the trunks, like tape. They look like a fault of the drawing.
- **Where.** Room, level 1, 8 seconds, versions 0 to 5. The clip at 12.8 seconds, versions 0 and 1 (`chips.jpg`).
- **Cause.** `symmetrical-texture-repetition`. Its cells are 0.05 of the height, about as wide as these things, so a mirrored
  cell brings a piece of wall or sky onto the dark. Taken out, every chip and band goes. The copies of finding 1 blur the chips, so mending that
  shows them more.
- **Worth doing.** Hold a cell back where its source and its place differ much in lightness, or where it lies across a strong edge.
  Taking the effect out is the cheap way, but mirrored rosettes are in the draft's bar (`docs/PLAN.md`). Not tried.

### 5. With the eyes open, one version is hard to tell from another

- **Seen.** Hillside and room at 8 seconds are the same picture in versions 0 to 3, but for which coil is where and which eye is open
  (`versions.jpg`, first two rows). The third row, eyes shut, is four different pictures.
- **Where.** Level 1, 8 seconds, versions 0 to 7, both scenes.
- **Cause.** The relief makes most of the look, and only its `amount` has a spread (0.1). Its ridge is 0.024 of the height in every
  version. Set to 0.016 or 0.036 it is a different picture: fine curls, or broad bands with large eyes (`ridge-size.jpg`).
- **Worth doing.** A spread on `size`, or a choice of two or three ridges. A fine ridge gives smaller eyes. The cost at each size was
  not timed. Not tried over versions.

## Trial 1: a clear middle and fainter copies

`psilocybin/trial-1.diff`, three values of the draft: `clear` 0.33 (was 0.12), `solidity` 0.15 at 0.5 and 0.2 at 1 (was 0.22 and
0.45). Drawn at 8 seconds on hillside and room in versions 0 to 3, and at 15 seconds in version 0 on hillside, room, street and the dim room
(`trial-1.jpg`, `trial-1-close.jpg`). `tests/test_profile.py` passes with it: nothing weakens from 0.5 to 1.

| Hillside, level 1 | Left trunk darker than its sky, levels | Second trunk | Detail outside the middle |
|---|---|---|---|
| The scene nearly unaltered (version 0, 3 s) | 155 | 144 | 8.67 |
| Version 0, 15 s, before and after | 46, 73 | 107, 135 | 4.51, 5.38 |
| Version 0, 8 s | 49, 65 | 57, 70 | 4.39, 5.15 |
| Version 1, 8 s | 51, 65 | 55, 69 | 4.44, 5.22 |
| Version 2, 8 s | 45, 59 | 57, 69 | 4.38, 5.07 |
| Version 3, 8 s | 57, 75 | 63, 75 | 4.39, 5.04 |

Darker: over the rows from 60 to 200, the row's middle lightness less its least. Detail: the mean step between neighbouring pixels,
outside half the height from the middle.

- **Better.** Coils, eyes, chair and mirror keep their edges out to the frame's border. Dark things are darker in every hillside frame measured.
- **Not mended.** At 8 seconds the left trunk is still largely pale, from the relief's rim and the parted colours. This trial is a part of the cure.
- **Worse.** The chips of finding 4 stand out more. The outward pull at the frame's edge, which only video 1 shows, is weaker.
  In the dim room little changes.
- **Lower levels.** Version 0 at 15 seconds, hillside and room: hardly any change at 0.5, crisper toward the border at 0.85.
- **Cost.** None that could be measured.

## Trial 2: round cells behind closed eyes

`psilocybin/trial-2.diff`, a small change to the soft look of `closed-forms`: `softComb`'s hexagon share 0.05 (was 0.45), its six-fold swing
0.02 (was 0.16), and the tiles' walls thicken where three meet, so that the space between is round. LSD's crisp look has none of
these lines. Drawn with the eyes shut on the hillside at 20 seconds, versions 0, 1, 3 and 4 (`trial-2.jpg`).

- **Better.** The stars are rings, as in the petals' eyes. The net of bars is a net of round openings.
- **No change** in version 3, which shows petals. Versions 2, 5 and 6, also petals, were drawn at a first setting of the trial (0.12 and 0.04) and
  did not change either.
- **Worse.** Versions 0 and 1 lose a shape that told them from the petals, so the scenes are more alike. A small three-sided figure
  shows where the thick walls meet. The colours are as they were.
- **Tests.** `web/tests/closed-forms.test.mjs`: 18 of 18 pass with it.
- **Cost.** None that could be measured.

## Time and flashes of the two trials

Milliseconds in the middle that `look.mjs` prints, 960 by 540, hillside at 15 seconds, 13 frames, two runs by turns. The browser test
ran beside some of the later ones, so a difference under about 200 means nothing.

| | Before | After |
|---|---|---|
| Trial 1, eyes open | 1767, 1564 | 1611, 1765 |
| Trial 2, eyes shut at 13 | 1839, 1913 | 1729, 1738 |

The most flashes in a second over 12 to 18 seconds of the clip, `uv run sensorium flash DIR --fps 12`: 0.5 in a quarter of any window
and 1.0 in any one block, before and after, for trial 1 (version 0) and trial 2 (version 1, whose eyes shut at 15.2 seconds).

## What is good, and is not to be lost

All in `good.jpg`.

- **The eyes in the coils at 1** (hillside, version 1, 15 seconds). They are made of the ground's own ridges and colours, and the
  coils lead into their lids. They are the clearest step from 0.85 to 1.
- **Colour** (moss, version 1, 15 seconds). Greens and browns are stronger and stay green and brown.
- **The way behind the lids** (hillside, version 1, eyes shut at 14, 16 seconds). The hill's outline stays in dark plum, and the pattern
  comes up from the ground first and the sky later.
- **The petals** (hillside, version 2, eyes shut, 20 seconds). Round, layered and soft at the edges.
- **Motion.** The coils stay on the hill while the clip's camera moves.

## What could not be seen

A graphics card, a phone or the page at its live speed. A clip with sound, on which the drift and the copies also swell. Trails: the clip
has only a camera that moves, and nothing in it walks by.
