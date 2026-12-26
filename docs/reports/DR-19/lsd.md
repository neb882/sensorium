# DR-19: a fresh look at the LSD draft

2026-12-25, branch `dr-19-lsd`. The order is `docs/work-orders/DR-19-a-fresh-look-at-three-drafts.md`. Nothing on the page, in the
drafts or in the tests is changed. What is said of the pictures is one agent's eye. It is no evidence that anything here is
like the real experience, and every figure in the draft stays "guessed".

The five findings, worst first:

1. At 1 the colour fringe splits the draft's own tiles and ridges, so the pattern is sharp only in the middle of the frame.
2. At 0.5, where the slider opens, the shut eyes see soft clouds with pieces of pattern in them, not sharp forms.
3. In an upright picture the fringe and the drift are nearly four times as strong as in a wide one, against the width.
4. At 0.5 the tiles stand alone, as stray stars that look stuck on.
5. At 1 a bright sky runs into the top of the scale and its clouds go.

Findings 1 and 2 were tried. Both trials did what they were meant to.

## What was drawn

All with `look.mjs`, at 960 by 540 unless said, with `CHROMIUM_HEADLESS_SHELL=playwright`.

| What | Level | Versions | Scenes | Seconds | Options |
|---|---|---|---|---|---|
| Versions | 1 | 0 to 7 | hillside, room | 3, 8, 15, 22, 27 | `--fresh 1 --fps 4` |
| Levels | 0.3, 0.5, 0.85, 1 | 0, 1 | hillside, room, moss | 15 | `--fresh 1 --fps 4` |
| Other scenes | 0.5, 1 | 0, 1 | `web/scenes/dream/street.jpg`, the dim room | 8, 15, 22 | `--fresh 1 --fps 4` |
| Eyes shut by the button | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 | `--shut 14 --fps 4 --between 2`, whole course |
| Eyes shut at the opening level | 0.5 | 0 to 4 | hillside | 17, 20 | `--shut 14 --fresh 1 --fps 2` |
| Motion | 1 | 0, 1 | `play:hillside` | 12 to 18 | `--run 6`, whole course |
| Large | 0.5, 1 | 0 | hillside at 1280 by 720, an upright cut of the room at 390 by 844 | 15 | `--fresh 1 --fps 4` |

- The dim room is `room.png` of `uv run python tools/scenes.py DIR --width 960`, at 0.12 of its linear light.
- The upright cut is the middle 233 columns of `web/scenes/room.jpg` (896 by 504), made larger to 780 by 1688.
- To turn an effect off, its strength was set to `[[0, 0]]`. An effect must not be taken out of the list for this: the seed of an
  effect goes by its place, so the blinks and the layout of all that follow it move.

**Against the page's own save.** `tools/page_clip.mjs --rise 10 --fall 10 --input-crf 0 --frames DIR` drew 30 seconds of the still
hillside at 4 frames a second. Its frames at 8, 15 and 22 seconds are the tool's frames: the same tiles, bends and shut eyes. The mean
difference is 6.1, 7.2 and 7.9 levels of 255, and 11 to 64 against the frames a quarter of a second before and after. What
is left was not looked into. The clip's input is coded as video and the tool's frame as JPEG, and that is the likely reason.

**The tool.** `look.mjs` of the order has no fault. `lsd/look.mjs` is a copy with one option more, `--seeds-of FILE`, which trial 1
needed: it gives each effect the seed it has in another list, so that a list in a new order can be laid beside the old one.

## Findings

### 1. The fringe splits the draft's own pattern

- **Seen.** In the middle third at 1 the tiles and ridges have single, clean lines. Outside it each line is a red, a green and a blue
  one, a few pixels apart, and they run together into a coloured blur. The star tiles at the right of the hillside are gone. The
  frame looks sharp in the middle and out of focus round it, as through a poor lens. The owner's words for this draft are
  angular, electric and sharply defined.
- **Where.** Room and hillside, level 1, version 0, 15 s; `lsd/cause-fringe.jpg`. The same in the frames with open eyes at 0.85 and 1: all
  eight versions on the room and the hillside, and versions 0 and 1 on the moss and the street. At 0.5 it is slight.
- **Cause.** `chromatic-aberration` stands after `surface-relief`, `surface-geometry` and `drifting` in the list, so it moves the red and
  the blue of lines that were just drawn. With its `spread` at 0 the tiles are whole to the frame's edge. With `drifting`, the relief's `paint`,
  the rosettes or the sharpening at 0 instead, the blur stays.
- **Worth doing.** Lay the fringe before the relief (trial 1). The references have the fringes on the scene's branches and edges, so they stay.
- **What is new.** DR-15 made the fringe thinner because it "hid the fine ridges". It still hides them, and by its place, not its width.

### 2. At the opening level the shut eyes see clouds

- **Seen.** Large soft patches of colour with parts of a pattern showing through at a quarter to a half of their strength. It is dim and
  blurred. A stranger would call it coloured fog. At 1 the same version is a sharp field from edge to edge.
- **Where.** Hillside, level 0.5, `--shut 14`, 17 s: versions 0, 3 and 4 in the left column of `lsd/trial-2.jpg`. In all five versions
  looked at there are clouds in part of the frame; versions 1 and 2 have the least. The draft's own long blink shows it without the button:
  street, level 0.5, version 0, 22 s.
- **Cause.** `closed-forms` gets `amount` 0.5 at 0.5, and by its own text that is "forms that gather and part". With 0.65 or 0.8 the
  clouds go.
- **Worth doing.** More of it from the middle of the slider up (trial 2). The slider opens at 0.5 and a spell of shut eyes comes about every
  16 seconds, so this is the first thing behind the lids that most visitors see.

### 3. An upright picture gets far more fringe and drift

- **Seen.** Thick red, yellow and blue doubles on every edge, the folding rack hard to make out and its legs gone. In the wide
  room the same rack is bent and still plain.
- **Where.** The upright room at 390 by 844, level 1, version 0, 15 s: second from the left in `lsd/upright.jpg`. One version and one
  scene were drawn.
- **Cause.** `chromatic-aberration` takes `spread * height` and `drifting` takes `amount * height`. In a picture 390 wide and 844 high
  the fringe is 10 pixels at the corner, a fortieth of the width; at 960 by 540 it is 6.5, a hundred-and-fiftieth. Many effects measure by the fitted height instead (`span` in
  `web/effects/nystagmus.js`, 219 here), and so does the fringe's own clear middle. With the fringe's and then the drift's strength
  multiplied by 219/844 the doubles go and the rack's rails run straight again (third and fourth in the sheet).
- **Worth doing.** Measure both by `span`. Wide pictures stay as they are to the pixel, since there `span` is the height. The Python has the same
  measure and has to follow. It touches every draft with these two effects, so it needs an order of its own and a look at each on an
  upright picture. The full step may be too much for the drift: a value between the two was not tried.

### 4. At the opening level the tiles are stray stars

- **Seen.** Ten to thirty separate stars and cogs, each with its own embossed edge, scattered over a plain wall with nothing between them.
  They read as stickers. At 1 the same places are a joined tiling.
- **Where.** Dim room, level 0.5, version 0, 15 s and version 1, 8 s; `lsd/lone-stars.jpg`. Fainter on the lit room, level 0.5, version
  0, 15 s, above the chair. On the hillside and the moss they do not show at 0.5.
- **Cause.** `surface-geometry`'s `amount` says how many tiles stand as well as how solid they are, and it is 0.4 at 0.5. At 0.7 the stars
  join into patches (top right of the sheet), but they also stand out more.
- **Worth doing.** Let a patch be whole at any level, and let `amount` below 0.7 or so change only how solid it is and how many
  patches there are. That is a small change to the effect. Raising the value alone brings 0.5 nearer to 1, which is not wanted.

### 5. A bright sky runs out of room

- **Seen.** At 1 the clouds over the hillside are a flat pale cyan. The input has grey clouds with clear shapes, and 0.5 keeps them.
- **Where.** Hillside, level 1, 15 s, all seven versions whose eyes are open then (0 and 2 to 7); `lsd/sky.jpg`. In the box from x 150 to 740, y 0
  to 140, this share of the pixels has a channel at 254 or 255:

  | Input | 0.3 | 0.5 | 0.85 | 1, version 0 | 1, versions 2 to 7 | 1, `brightness-alteration` at 0 |
  |---|---|---|---|---|---|---|
  | 0.00 | 0.01 | 0.12 | 0.48 | 0.62 | 0.57 to 0.66 | 0.01 |

  The street's sunset sky does it far less (0.07 at 1).
- **Cause.** `brightness-alteration` adds up to 0.45 of a stop, and its wave 0.18 more, to bright places as to dark. It was raised so that a dark
  scene lifts. With it at 0 the clouds come back. With the colour or the sharpening at 0 they do not (0.56 and 0.63).
- **Worth doing.** Let the lift fade out toward the bright end, so that dark scenes keep it and a sky keeps its clouds.

## Trial 1: the fringe under the pattern

`lsd/trial-1.diff`. `chromatic-aberration` moves from after `drifting` to before `surface-relief`. No value changes.

- **After.** Tiles, stars and ridges have single lines out to the frame's edge. The hillside's right half is a field of stones and stars where it was a
  blur, and the wall right of the room's mirror carries stars that could not be seen before. The scene's own edges keep their fringes.
  `lsd/trial-1-hillside.jpg` (versions 0 and 3), `lsd/trial-1-room.jpg` (versions 0 and 5), `lsd/trial-1-close.jpg` (two crops, and the room
  at 0.5). Also drawn: versions 0, 2, 3 and 5 at 8 and 15 s, and hillside, room and moss at 0.5 and 0.85.
- **Worse.** The fringes on the scene's own edges are a little stronger in colour, since the relief now works on them: the mirror's post and the fallen
  trunks at the lower right of the hillside show it. If that is too much, less `spread` is the remedy. The tiles are more
  prominent over the whole frame, so the surfaces are busier. On the moss little changes.
- **To land it.** The seeds go by the place in the list, so the layout of every version is dealt anew: the sheets were drawn with `--seeds-of
  web/profiles/lsd-draft.json` and the page would show other tiles. One plain draw without it (hillside and room, versions 0 and 3) is as sharp.

## Trial 2: forms from the opening level

`lsd/trial-2.diff`. `closed-forms`' `amount` gets a point, 0.65 at 0.5. Its ends stay at 0 and 1, so it never falls.

- **After.** At 0.5 a whole sharp pattern stands in all five versions, still dimmer than at 1 and without the ribbons in front.
  `lsd/trial-2.jpg` (versions 0, 3 and 4). At 0.4 there are still clouds, and 0.85 adds the ribbons and more light
  (`lsd/trial-2-steps.jpg`). 0.8 at 0.5 was drawn too and is closer still to the picture at 1.
- **Worse.** 0.5 lies nearer to 1 than it did, and the coming and going of forms in the clouds moves down to about 0.4. From 0.85 to 1 there is
  little step behind shut eyes, before and after. The picture is stronger in colour than the old 0.5, with the same colours as at 1 and none new.

## Cost and flashes

Milliseconds a frame in the middle, in software, two runs one after the other with nothing else drawing. The runs differ by
more than the trials do: neither trial costs anything that shows here.

| | Before | After |
|---|---|---|
| Trial 1, hillside, level 1, version 0, 15 s | 1475, 1636 | 1430, 1621 |
| Trial 2, hillside, level 0.5, version 0, shut at 13, 17 s | 1667, 1590 | 1564, 1518 |

The most flashes that a quarter of a window makes in a second (`uv run sensorium flash DIR --fps 12`), over the six seconds of `play:hillside` from 12 s:

| | Before | After |
|---|---|---|
| Trial 1, level 1, version 0 (eyes open) | 0.5 | 0.5 |
| Trial 1, level 1, version 1 (the eyes open at 15 s) | 1.0 | 1.0 |
| Trial 2, level 0.5, version 1 (the eyes open at 15 s) | 0.5 | 1.0 |

All are within the limit.

## What is good

In `lsd/good.jpg`, in reading order:

- **The straight ridges with sharp corners.** Nests of hexagons and diamonds lie on the chair, the carpet and the blind, and the chair is still a
  chair (room, version 3, 15 s, level 1). This is the draft's own mark, and no other finding should be bought with it.
- **The woven chevrons behind shut eyes.** Hard edges, layers with shadows, no pure screen colours (hillside, version 1, `--shut 14`, 16 s, level 1).
- **The low end.** At 0.3 the room is itself, richer in its own reds, with a trace of ridges on the wall (room, version 0, 15 s).
- **Colours with the eyes open.** Bricks, hedge and sunset keep their hues and gain strength (street, version 0, 15 s, level 1).

Also good: in the six seconds of motion the pattern goes with the ground, with no pop and no sudden stop in version 0. When
the eyes open the pattern fades off the scene over about a second. What stays of the scene as the lids shut (14.5 s) is quiet and dim.

## What else was seen

- With the eyes open, versions differ in which tile stands where and in how the trunks bend, not in kind. Behind shut eyes they differ
  plainly, though three of the four at 1 are a wheel of striped feathers with star eyes (versions 0, 2 and 3).
- 0.85 is a clear step on from 0.5. From 0.85 to 1 the step is small, on all three scenes.

## Not seen

A graphics card, a phone in the hand, a camera, and any clip with its sound. All of it was drawn in software. Frames were looked at as stills, and the motion
as frames in a row at 12 a second, not played. The upright shape was drawn on one scene and one version. Nobody has rated any of this.
