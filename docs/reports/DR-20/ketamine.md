# DR-20: a fresh look at the ketamine draft

2026-12-26, branch `dr-20-ketamine`. The order is `docs/work-orders/DR-20-a-fresh-look-at-dmt-and-ketamine.md`. Nothing on the page, in the
drafts or in the tests is changed. What is said of the pictures is one agent's eye. It is no evidence that anything here is
like the real experience, and every figure in the draft stays "guessed".

The five findings, worst first:

1. In the hall and in the endless dark the far world is the sharpest and most coloured thing in the frame, and it gets sharper as the level rises.
2. The hall and the floating dark move in jerks, 5 new pictures a second at 1, because the hold on frames freezes the place as well as the world.
3. The hall is one picture in every version that has it. Versions 0 and 9 cannot be told apart.
4. Outdoors, the place of lights is two thirds empty black, and reads as a photo taken against the light.
5. At 0.3 and 0.4 the endless dark begins as a dirty smudge in a corner.

Findings 1 and 2 were tried. Both are changes to the draft alone, and neither costs time that shows.

## What was drawn

With `look.mjs`, whole courses at 960 by 540 unless said, `CHROMIUM_HEADLESS_SHELL=playwright`. A frame took about 0.3 seconds and not the 1.6 to 2.8
the order reckons with, so nothing was left out, and the stills were drawn at 960 and not at 640.

| What | Level | Versions | Scenes | Seconds | Options |
|---|---|---|---|---|---|
| Versions | 1 | 0 to 11 | hillside, room | 3, 8, 15, 22, 27 | blinks off, `--fps 4 --between 2` |
| The draft as it is | 1 | 0 to 3 on both; 5, 8, 9, 11 on the room at 8, 15, 22 | hillside, room | 3, 8, 15, 22, 27 | the same |
| Levels | 0.3, 0.5, 0.7, 0.85, 1 | 0 to 2 | hillside, room | 15 | blinks off, the same |
| Low levels | 0.3, 0.4 | 2, 4, 6, 7, 10 | room | 15 | `--fresh 1 --fps 4` |
| Other scenes | 0.7, 1 | 0, 1 | street, living room, dim room | 8, 15, 22 | blinks off, `--fps 4 --between 2` |
| Eyes shut by the button | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 | as it is, `--shut 14` |
| Eyes shut lower down | 0.4, 0.5, 0.7 | 0 | hillside | 18 | as it is, `--shut 14 --fresh 1 --fps 4` |
| Motion | 0.7, 1 | 0, 1 | `play:hillside` | 12 to 18 | as it is, `--run 6 --width 640`, 12 a second |
| The top | 1 | 0, 1, 2 | `play:hillside` | 10 to 20 | as it is and blinks off, `--run 10 --width 640` |
| Large | 0.7, 1 | 0 | hillside at 1280 by 720; an upright room at 390 by 844, versions 0 to 2 | 15 | blinks off |
| Holds | 0.7, 1 | 0 | room | 14 to 18 | blinks off, `--run 4 --fps 24 --width 640` |

- "Blinks off" is a copy of the draft with `closed` of `blinks` at `[[0, 0]]`. Below 0.45 the draft has no blinks, so frames at 0.3 and 0.4 are the draft as it is.
- The dim room is `room.png` of `uv run python tools/scenes.py DIR --width 960`, at 0.12 of its linear light. The upright room is the middle 233
  columns of `web/scenes/room.jpg`, made larger to 780 by 1688.
- `ketamine/sheets.py` laid the sheets and counted the holds.

**Against the page's own save.** `tools/page_clip.mjs --rise 10 --fall 10 --input-crf 0 --frames DIR` drew 30 seconds of the still hillside at 4
frames a second, the draft as it is, version 0. At 8, 15 and 22 seconds its frames and the tool's differ by 0.6, 0.6 and 0.8 levels of 255 in the mean, and by 3 to 7.5
from the frame before or after. They agree.

## Findings

### 1. The far world is the sharpest thing there

- **Seen.** At 1 a grey, dim hall ends in a street with every brick, twig and window clear, its hedge green and its sky
  orange and violet. The living room there has a green sofa and red cushions. In the endless dark, where everything else is blurred, the room is a small crisp
  photograph. It looks stuck on. The draft's bar is grey, soft, hazy.
- **Where.** `ketamine/far-world.jpg`. Blinks off: street, 1, version 0, 22 s; living room, 1, version 0, 22 s; room, 1, version 7, 8 s. The draft as it is: room, 1, versions 0 and 2,
  22 s. It is so in all ten versions of 12 that have these two places. The place of lights does not have it (last frame).
- **Cause.** `visual-acuity-suppression` stands before `receding` and `adrift` in the list. These make the picture smaller, and its blur with it. The
  blur as it lies on the frame, in hundredths of its height, worked out from the curves without waves or spreads:

  | Level | Place of lights | Hall | Endless dark |
  |---|---|---|---|
  | 0.5 | 0.75 | 0.57 | 0.75 |
  | 0.7 | 0.99 | 0.59 | 0.65 |
  | 0.85 | 1.17 | 0.54 | 0.52 |
  | 1 | 1.35 | 0.45 | 0.34 |

  So the blur grows in the file and falls on the screen. The colour is `greyness`, 0.35 at 1. DR-16 measured colour over the whole
  frame, where the grey hall hides what the window keeps.
- **Worth doing.** Lay the blur after the two places, and drain more colour in them (trial 1).

### 2. The place moves in jerks

- **Seen.** The columns of the hall jump, stand still, and jump. The slow sinking backward, and the floating in the endless dark, come as a row of
  stills. With the eyes open it is the first thing seen in motion.
- **Where.** `ketamine/trial-2.jpg`, left: one row of pixels at 24 frames a second, time downward. Every edge is a stair. In 4 seconds of the room, version 0, there are 20 new pictures at 1 and 25 at 0.7.
  In the ten seconds of the top on `play:hillside` at 12 a second, 49 of 120 frames are new in version 0 and 44 in version 2. In version 1 all 120 are. The draft as it is shows it too: in version 0, with
  the eyes open from about 14.8 s, 38 of the 62 frames from there on are the same as the one before.
- **Cause.** `frame-rate-suppression` stands after `receding` and `adrift`, so its hold of 0.2 seconds at 1 takes the whole frame. `hanging-lights` stands
  after it, which is why the place of lights glides.
- **Against the sources.** The stutter itself is sourced: `docs/SUBSTANCES.md` lists it as prominent at higher doses. But video 1 holds no frame, and reply 047 calls the frame rate
  of two of its three clips smooth and of the third 6 to 10 a second. None of them has a place that stutters.
- **Worth doing.** Let the world stick and the place glide (trial 2).

### 3. One hall for every version

- **Seen.** Rounded square arches with the same thin light rims, the same wet floor, the same tilt at the same second. Only how far off
  the world is differs. "Another version" can give a visitor the picture they had.
- **Where.** `ketamine/halls.jpg`: versions 0, 9, 11, 5 and 8 on the room at 15 s, blinks off, and at 22 s as they are (11 has its eyes shut). The mean difference between
  versions 0 and 9 at 15 s is 1.3 levels of 255 on the room and 0.6 on the hillside. In the endless dark no two of the five versions are nearer than 13.7. It is five
  of these twelve versions, and a third of all by the shares.
- **Cause.** The only thing that a version deals to `receding` is the spread of `distance`, 0.15. Its `ribs`, `round`, `walls`, `soft` and `pace` have no spread and no choice, and its sway goes by the clock alone.
- **Worth doing.** A second choice in the draft, `hall`, over those five. It moves no other version, since a choice is dealt by its own name. The bottom row of the sheet is
  a probe of it: the vault as now; a bare round tunnel (`ribs` 0, `round` 1, `soft` 0.5 at 1, `walls` 2 at 1); a flat ceiling with shallow columns (`round` 0, `ribs` 0.35, `pace` 0.12, `soft` 0.3 at 1).
  The bare tunnel has none of the hard rims. In both new ones a curved line of the world's reflection stays on the floor. A sway of its own for each version would need a small change to the effect.

### 4. Outdoors, the lights leave most of the frame empty

- **Seen.** A grey sky with bare trees, and under the ridge nothing at all. A stranger would say that the photo was taken against the light. Over ten seconds only the sky moves.
  In the bedroom and the living room the same place is the best thing in the draft.
- **Where.** `ketamine/black.jpg`: hillside, 1, version 1 at 8 s and version 3 at 22 s as they are. Of the frame, 64 to 69 percent is under 8 levels at 8, 15 and 22 s in both versions,
  against 47 to 53 percent in the bedroom.
- **Cause.** The sky is one large light, and `dark` at 1 takes all the rest. FX-104 gave the lines 0.15 of their strength beside a large light, so nothing goes out from the ridge into the black.
  With `dark` at 0.75 a trace of the slope comes back (bottom middle), but the bedroom loses its clean black (bottom right). So a lower value is not the answer.
- **What is new.** FX-104 reports the black as asked for. What it does not say is that nothing happens in it.
- **Worth doing.** Something slow in the black where one light fills the top or a side of the frame and the rest is dark: the lines that reply 047 describes, let go from the edge of the sky and drifting down into the
  dark. That is new drawing in `hanging-lights`. Not built.

### 5. The endless dark begins as a smudge

- **Seen.** A black stain with a dirty grey edge on the wall in the upper left corner. It looks like mould, or a thumb on the lens. The rest
  of the room is plain. At 0.4 it is in several corners at once, and is still a stain and not a dark that closes in.
- **Where.** `ketamine/corners.jpg`: room, 15 s. At 0.3 plain in version 2 and a trace in 7 and 10. At 0.4 in all five versions. Every course to 1 passes through it on the way up and
  down: a trace is there in version 2 at 27 s.
- **Cause.** `adrift`'s `distance` rises from 0.15 on, and its dark comes in unevenly from the edges. With `distance` starting at 0.3 the corner's mean goes from 84 to 188 at 0.3 and from 7 to 50 at 0.4
  (version 2, the upper left 90 pixels).
- **Worth doing.** Start it later, and let the first of the dark be wide and faint on all sides, as the soft dark edge that reply 047 describes in one clip. The later
  start is a value. The even first edge is a small change to the effect.

## The question: the room at 0.7

`ketamine/question.jpg`: the draft at 0.7, version 0, seconds 3, 8, 15, 18 and 22, blinks off, over the same frames with `greyness` and `vividness` at 0.

**It is more than a grey filter with a slow swing. The grey is hardly there.** Without greys and colours the chair is a little redder and the curtains a little warmer, and nothing else
changes. What the draft does at 0.7 is the hall.

- **What reads as disconnection** is the distance: the room is over there, behind a frame, and a dark wet floor lies between. That is there at 8, 15, 18 and 22 s. At 15 s the doubled copies add to it: the
  chair and the rack do not hold together.
- **What works against it** is that the room over there is as clear and as red as it was. The world is far away and not strange. At 8 and 22 s it is a good photograph in a frame.
- **At 3 s** there is nothing to see but a slight softness.
- The other two places at 0.7 (versions 1 and 2, 15 s) read as cut off without a wall: one by the doubling and the dark, the other by the tilt and the drift.

## Trial 1: a far world that is soft and grey

`ketamine/trial-1.diff`. `visual-acuity-suppression` moves to after `adrift`. `greyness` goes from 0.22 to 0.3 at 0.5 and from 0.35 to 0.65 at 1, with a point of 0.45 at 0.7. The place of lights has its own
greyness and keeps it: with both trials in, version 1 as it is differs from today by 0.17 of 255 or less at 8, 15 and 22 s.

- **After.** The street, the sofa and the chair are muted, twigs and bricks run together, and the hall's rims are no longer hairlines. `ketamine/trial-1.jpg` (street, living room, room, hillside; versions 0, 2 and 4) and
  `ketamine/trial-1-levels.jpg` (0.5, 0.7, 1). In the world's window (x 310 to 670, y 190 to 375, version 0, 22 s, 1), the largest less the smallest channel, and the step from a pixel to the next:

  | | Colour, before | after | Step, before | after |
  |---|---|---|---|---|
  | Street | 16.0 | 9.8 | 9.0 | 5.9 |
  | Living room | 24.8 | 15.2 | 4.1 | 3.1 |

- **Not enough of it.** The world is still easily read, and the chair is still red. In the endless dark the small world is still the clearest thing.
- **Worse.** The grain of the stone and the reflections on the floor lose some of their edge. At 0.5 the hall is softer too. PR-01 found an early version too grey at 1. That one had no hall, but the warning stands.
- **A way that was dropped.** The blur left where it is and made up to four times wider in these two places: the world then was a blur behind a knife-sharp rim, and a frame
  took 1.6 to 2 times as long.
- **To land it.** Seeds go by the place in the list, so `receding`, `adrift` and others are dealt anew: which clouds and shapes a version has. The sheets were drawn with `docs/reports/DR-19/lsd/look.mjs --seeds-of` a copy of
  today's draft.

## Trial 2: the world sticks, the place glides

`ketamine/trial-2.diff`. `frame-rate-suppression` moves to before `receding`. No value changes.

- **After.** `ketamine/trial-2.jpg`, right: every edge of the hall is a smooth slope. All 96 frames of 4 seconds are new, at 0.7 and at 1. On `play:hillside` from 12 s, 72 of 72 are, where 29 were in
  version 0 and 28 in version 2. The largest step between two frames in version 0 goes from 5.8 levels to 2.5. The world inside still sticks, so the draft keeps its stutter where the sources have it.
- **Worse.** The stutter is less plain, since it is now only in the small window: at 1 it is easy to miss on a still picture. If it is to stay plain, `hold` can be raised. That was not tried.
- **To land it.** The seeds move as in trial 1. The two go together well: both were drawn in one draft, as it is, on the room at 1, versions 0 to 2, with nothing odd.

## Cost and flashes

Milliseconds a frame in the middle, in software, hillside at 1, blinks off, 15 s, nothing else drawing, two runs each:

| | Today | Trial 1 | Trial 2 |
|---|---|---|---|
| Version 0 | 303, 294 | 298, 298 | 296, 332 |
| Version 2 | 250, 247 | 251, 249 | 254, 282 |

The most flashes that a quarter of a window makes in a second (`uv run sensorium flash DIR --fps 12`), `play:hillside` from 12 s, blinks off: 0.5 in version 0 and 0 in version 2, the same for today and both trials.
The draft as it is, versions 0 and 1 at 0.7 and 1, is within the limit too.

## What is good

In `ketamine/good.jpg`, in reading order:

- **The bedroom where only the lights are left** (room, 1, version 3, 15 s): soft, near grey, doubled, and plainly the room.
- **The stones behind shut eyes** (hillside, 1, version 2, `--shut 14`, 16 s). Heavy, cold, slow, and each of the four versions is another place.
- **The endless dark** (room, 1, version 6, 22 s): the great blurred ring passes in front of the world. No other draft has such depth.
- **The living room in the dark** (1, version 1, 15 s): the lamp and the window hang there and the sofa is gone.
- **The way in at 0.5** (room, version 0, 15 s): the wall is just there, the chair is doubled.
- **The doubling at 0.3** (room, version 1, 15 s): a low level that can be seen and is quiet.

## What the owner would most want to be shown

They have said nothing on this look since it was rebuilt. In this order:

1. **The three places at 1, in motion:** versions 0, 1 and 2 on the room, ten seconds each. The question is which of the three is most like it, and whether any should go. All else hangs on that.
2. **The hall with and without trial 2,** in motion. A still does not show it. The question is whether the place should stutter.
3. **The hall with and without trial 1,** the living room at 1. The question is whether the world at the far end should be clear or lost.
4. **The eyes shut at 1,** version 2: the draft shuts them for up to 8 seconds at a time, and most of what a visitor sees at the top may be this.

## What else was seen

- With the eyes shut by the button at 0.4 the screen is wholly black, and so it is as a course comes down (26 s, all four versions). `amount` of `corridor` starts at 0.45. It may be meant. A visitor may take it for a fault.
- The slices still step through curtains and the glass door at 8 s in the hall at 1 (living room and room, version 0). DR-16 told of it. Video 13 has such strips, and reply 047's three clips have none.
- The hard rim at 0.3 (known) looks like the frame of an old television.
- From 0.7 to 0.85 to 1 each place is a clear step on. An upright picture works in all three places.

## Not seen

A graphics card, a phone in the hand, a camera, and any clip with its sound. All of it was drawn in software. The motion was looked at as frames in a row and as rows of pixels
over time, not played. Trial 2 most of all wants to be seen playing. Nobody has rated any of this.
