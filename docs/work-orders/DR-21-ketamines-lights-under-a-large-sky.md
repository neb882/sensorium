# DR-21: ketamine's place of lights, where the picture has a large sky

> **Status 2026-12-26:** the trial is done (03829ff, `docs/reports/DR-21.md`). The main session chose A and B together. **Built (541b41f), in one round, and merged with the reviewer's mend:** the picture jumped where a pale car or a widening pole brought the rule in or out (a block by 182 levels of 255 in one frame, now 17). What was built is in the last section, "The choice".

**Branch:** `dr-21`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **This is a trial:** three ways are tried and drawn. The main session looks at the pictures and chooses. Nothing is built to last until then.

## Why

The ketamine draft has three places, and a version takes one of them. In the third, `hanging-lights` (FX-104), the picture falls into black where it stands and only its lights are left. In most pictures that works. In a room a window hangs in the dark. In `web/scenes/dream/street.jpg` the sky, the lit windows and the kerbs stay. In `car-park.jpg` the lamps and the lines on the floor do.

The page opens on the hillside, and there it does not work. The sky stays whole, and all that is under the ridge is flat black: 0.59 of the frame at 0.7 and 0.69 at 1 (`docs/reports/FX-104.md`). It looks like a photograph taken too dark. A visitor whose version has this place sees that twice in the course. About a third of the versions have it: 1 and 3 among the first eight.

**The cause.** `LEVEL` makes one level for the whole frame: the light that a tenth of the 32 by 18 cells lie above. On the hillside the sky alone is more than that tenth, so nothing under it can pass. Given the slope without its sky, the effect keeps its logs, stones and patches of snow, with wavy lines of their own light round them, and that looks right. More `lights` does not help (0.5 in place of 0.1 takes the black from 0.66 to 0.56), and `mute` is not the cause.

The place is built to what a second model saw in one replication (`docs/exchange/047-what-follows-the-sound-low-levels-and-dissociatives.reply.md`, part D, "Edge of disso-hole"): lights hang in the black, each two or three times, and thin wavy lines of their own colour drift off them. Nobody has rated it. No source shows this place outdoors, so each way below is guessed.

## When it acts

Only where **one light holds the top of the frame and nearly nothing else is lit**. Measured on the 32 by 18 cells, in linear light. "Lit" is a cell over 0.45 of the level. "The sky" is what is lit and joined to the top edge, going down each column.

| Picture | Share of the top edge that is lit | Lit share of all that is not the sky |
|---|---|---|
| `web/scenes/hillside.jpg` | 1.00 | 0.00 |
| `street.jpg` | 0.94 | 0.20 |
| `waiting-room.jpg` | 0.75 | 0.12 |
| `kitchen.jpg` | 0.75 | 0.18 |
| `shop.jpg` | 0.62 | 0.07 |
| `web/photo.png`, the moss path | 0.62 | 0.27 |
| `living-room.jpg` | 0.50 | 0.20 |
| `web/scenes/room.jpg`, the bedroom | 0.44 | 0.25 |
| `car-park.jpg` | 0.00 | 0.34 |
| `room()` of `tools/scenes.py` at 0.12 of its light | 1.00 | 0.00 |

The page's own level agrees with these figures within 0.02. In the course the hillside's top edge is 0.91 to 0.97, since its trunks and its cloud move.

All three ways act only here, and come in softly, or a cloud or a passing car switches the whole ground on and off:

- on the top edge: off at 0.75 and under, full at 0.85 and over;
- on the rest: full at 0.05 and under, off at 0.10 and over.

With those ends the hillside is full and so is the dim room, whose bare lit wall reaches the top. Every other picture in the table is off. In the dim room the floor would then keep some light. That may be no harm: draw it and say.

## The three ways

Each is a change to `web/effects/hanging-lights.js` behind a parameter of its own that is 0 today, so that they can be drawn side by side and together.

| | What is seen | How it might be done |
|---|---|---|
| A | **The ground keeps its own lights.** Pale logs, stones and snow hang in the black under the ridge, few and apart, and drift | A second level, found from the cells that are not the sky, for what lies outside it. Keep its lights dimmer than the sky and muted. They must be things with a shape and not a grain of bright pixels. **Draw it twice: with the wavy lines round them, and without** |
| B | **The skyline comes off in lines.** Thin wavy lines of the sky's own light leave the ridge and sink slowly into the black, wide apart, and are gone after 0.3 to 0.4 of the frame's height | Today's lines end 0.15 to 0.2 from a light, and beside a large one they have 0.15 of the strength, because round a window they read as the lines on a map. So this needs a distance of its own below the skyline. If they read as a map here too, say so |
| C | **The sky comes apart.** Over some seconds dark seams open in it, and three to six pieces of sky float slowly off from one another in the black, each with its trees and clouds | Seams from slow noise that widen with `dark` and with `info.seconds`, and an offset for each piece. `lightAt` mirrors what lies past the frame's sides: a piece shows black there and never mirrored picture |

Then try A and B together, and any two others you find worth it.

## What must stay

- **At 0 it is today's.** Save today's frames before you edit. With your parameters at 0 every one of them differs by 0. `web/tests/hanging-lights.test.mjs` does not compare with them, so this is your own check.
- **Where it does not act it changes nothing to speak of.** With your parameter on, the bedroom, the street, the car park and the moss path differ from today by a mean of at most 1 level of 255, at 0.7 and at 1, second 11.
- The other two places are not touched.
- No mirrored picture. [The owner calls that tacky and inaccurate.] No blur along the radius. [A dead end on record in `docs/PROGRESS.json`.]
- The picture is the visitor's own. Nothing is drawn that is not in it, the lines of its own light aside.

## Draw

With `docs/work-orders/DR-19/look.mjs`, which draws the page's own course frame by frame. Its head says how. It draws LSD, the still hillside and version 0 unless told otherwise, so always give `--profile`, `--scenes` and `--versions`. A lone still from `tools/compare.mjs` has no copies in motion and no course. In version 1 the lids begin to close at 13.2 s. The eyes are open again by 21.3 s at 0.7 and by 22.8 s at 1.

1. **Today and each way, side by side:** version 1, set at 0.7 and at 1, seconds 8, 9.5, 11 and 23, on `play:hillside` and on two more pictures with a sky over darker ground. Find those two on Wikimedia Commons: freely licensed, no people, one with a sunset or a coloured sky. Keep them in `out/`, commit neither, and name each with its licence in the report. Give each one's two figures. A sunset may not pass, where its blue is far darker than its horizon: if so, say it and draw it all the same. If the network refuses, use two crops of `hillside.jpg` (896 by 504): x 256 to 896 with y 0 to 360, and x 0 to 448 with y 0 to 252. Both measure 1.00 and 0.00.
2. **The controls:** the bedroom, the street, the car park, the moss path and the dim room at 0.7 and at 1, second 11, today and each way.
3. **The motion:** `--run 4` from second 8, at 0.7, on `play:hillside`, each way: a strip of every fourth frame, and the flash count (`uv run sensorium flash`). There is no limit to meet: count it and write it down.
4. **Upright:** 390 by 844, `play:hillside` at 0.7, second 11, each way.
5. **The rise:** `--profile ketamine-draft --scenes play:hillside --versions 1 --levels 0.4,0.5,0.6,0.7 --seconds 11`, for the way you like best. `dark` is 0, 0.17, 0.56 and 0.90 there, so 0.4 shows no change.

Keep each sheet under 400,000 bytes, and at most ten of them, in `docs/reports/DR-21/`. The two found pictures may be in the sheets if their licence allows it and is written beside them.

## A second, small thing

With the eyes closed by the button at 0.4, the ketamine draft's screen is black all over, and it looks like a page that has stopped. `corridor.amount` starts at 0.45, `closed.light` is 0, `visual-noise` scales its grain by the light under it and so draws nothing on black, and `after-images` is gone about two seconds after the eyes shut.

Try one or two ways to have something dim there from about 0.2. One is a `light` that rises a little and is back at 0 by 0.6, so that the corridor's black stays black, with the grain on it. Draw with `--shut 11 --seconds 15,18` at 0.2, 0.3, 0.4, 0.5 and 0.7, before and after. Do not bring the corridor lower. `web/tests/after-images.test.mjs` holds this view at 0.3 to a brightest value of 26: stay under it.

## Report

`docs/reports/DR-21.md`, at most a page and a half:

- for each way, what it looks like at its best and at its worst, and on which picture;
- the share of the frame under 8 levels of 255 on the hillside at second 11, today and each way, at 0.7 and 1;
- the differences on the controls;
- the milliseconds a frame, before and after, in software;
- which one you would take, and what it would still need;
- the parameters you added, with the values you drew.

An honest "none of them is better than today" is a result.

Commit the trial code to the branch. It need not pass the whole suite, and no test is owed yet, but `web/tests/hanging-lights.test.mjs` passes. Then stop: the main session answers with its choice, and you build that one to last, with tests, in the same session.

## The choice

The main session looked at every sheet of the trial at full size (2026-12-26). **A and B together are built to last, with the mends below. C goes, and `rings` with it.** C's seams are a black tree that stands before the sky. A gives the black something to hold, and B ties it to the sky. The builder's report asked for most of the mends.

### What changes from the trial

| | In the trial | Wanted |
|---|---|---|
| A, the size | At the hillside's right one joined clump is a third of the frame's height across. Upright, a slab of slope fills half the width. On the field at 1, second 23, one disc of grass is lit as by a torch | Few small things, apart. Measure the noise by the shorter side. Where a patch of ground is all lit, keep only what stands out in it |
| A, the way in | At 0.7, second 8, the patches are lighter than the slope they lie on, since they are given 1.6 times their light before the slope has sunk | They stay while the rest sinks. The added light comes only once the ground is black |
| A, the lines | Two closed loops at the hillside's left edge read as a map | No lines round A's lights |
| A, near the sky | The sky's light lifts the level of the ground beside it | The sky is left out of the ground's level, both in the blur under `under` and in `max(own, 0.28 * min(near, level.g))` |
| B, the first line | It runs close under the ridge for a third of the width and reads as a second ridge | A line is not seen until it is well clear of the ridge, and each has a slope of its own, so that none runs beside the ridge or beside another for long |
| Both, a dim room | It passes the rule. Faint lines run down its door frame | Neither acts there. A second condition, by the mean of the strongest channel over the sky's cells, linear, in the picture the effect is given: off at 0.17 and under, full at 0.24 and over. In the draft at second 11 it is 0.37 to 0.39 on the hillside, about 0.3 on the sunset and the field, and 0.09 or less in the room at 0.4 of its light. A sky dimmer than that, such as `dusk` of `tools/scenes.py`, is left as today, and that is accepted |
| Under the rule, the sky | On the field the darker blue corner of the evening sky goes black along a soft diagonal, today too | Where the rule holds and `under` or `falls` is over 0, all of what it calls the sky stays |
| Closed eyes | Black all over from 0.2 to 0.45 | `closed.light` as you tried it, at 0.04 |

The draft sets `under` and `falls` for this place. Its `source` says what they are built to, that no source shows this place outdoors, and that every figure is guessed.

### Done when

**The skyline of these checks** is found from the picture and not from the effect: in each column the last row with a channel over 24 of 255, in the same second's frame with `under` and `falls` at 0, then the median over 9 columns. It is not quite the effect's own, which is smoothed: leave yourself room.

**A block** is a square with a side of an eighteenth of the frame's shorter side. Blocks are counted from the top left, their edges rounded to whole pixels, and a part block at the far side counts. A ground block lies wholly more than 0.06 of the height under the skyline. It is lit where at least 1 pixel in 50 has a channel over 24. **A patch** is lit ground blocks that touch by a side.

"The effect alone" is a profile with `hanging-lights` only, `split`, `float` and `mute` at 0. "In the draft" is the page's course by `look.mjs`, at 640 by 360 unless another size is named.

| | Check | How it is held |
|---|---|---|
| 1 | In the draft, `under` 1 and `falls` 0, on `play:hillside`: at least four patches, none more than 5 blocks wide or high. Versions 1 and 3; at 0.7 seconds 9.5 and 11; at 1 seconds 9.5, 11 and 23. [Today: none. The trial: 3 to 12 patches, up to 16 blocks wide.] | a test for version 1, 0.7, second 11; the rest measured once |
| 2 | The same at 390 by 844, version 1, 0.7, second 11. [The trial: one of 16 by 16.] | the same test |
| 3 | The lights stay and are not lit up. The effect alone on `web/scenes/hillside.jpg`, `dark` 0.5: no ground block is lighter in the mean with `under` 1 than the same block at `dark` 0, by more than 6 of 255. [The trial: 11.] | a test |
| 4 | No lines round A's lights. The effect alone on the same picture, `dark` 1, `under` 1, `falls` 0: ground more than 0.1 of the height under the skyline differs between `trails` 1 and 0 by at most 6. [5 without the lines, 66 with them.] | a test |
| 5 | The sky lends the ground nothing. Two made pictures that differ only in the sky's linear light, 0.35 and 0.8, `dark` 1, `under` 1, `falls` 0, `trails` 0: the ground more than 0.1 of the height under the sky is the same to within 6. [The trial: 61.] | a test |
| 6 | The sky stays whole. A made sky that fades to half its brightest light toward one side, over dark ground, `dark` 1, `under` 1: every pixel of the sky is within 6 of `dark` 0. [The trial takes a third of it to black.] | a test |
| 7 | B leaves the ridge. In the draft, version 1, 0.7, second 11: `falls` 1 and 0 differ by at most 6 anywhere less than 0.05 of the height, straight down, under the skyline, and by more than 20 in some pixels more than 0.2 under it. [The trial fails the first half.] | a test; version 3 measured once |
| 8 | The rooms. In the draft, version 1, second 11, at 0.7 and 1: the bedroom, the moss path (`web/photo.png`), the street, the car park and the dim room at 0.12 and 0.4 of its light give the same bytes with `under` and `falls` at 1 and at 0. [In the trial only the dim room differs.] | a test for the bedroom and the dim room at 0.4; the rest measured once |
| 9 | With both at 0, every frame with the eyes open is today's | your frames from before the change, by their bytes |
| 10 | The rule does not come and go. Over the hillside clip's 240 frames, as the effect is given them at 0.7, how far it acts stays over 0.9. Work it out outside the page by the effect's two conditions, and say how | measured once |
| 11 | The cost in software at 640 by 360: where the rule is off at most 3 percent more, where it holds at most 20 percent more. [The trial: about 29 percent.] | the middle of five runs of each, taken in turn with the code from before. If it cannot be met, say what it costs and what you would drop |
| 12 | Closed eyes. Shut at second 11, second 18: the brightest value is 12 to 25 at 0.2, 0.3 and 0.4. At 0.7 the frame is today's, byte for byte. [Today it is 0 at all three.] | a test |

A test fails when what it covers is broken: say which break you made for each. That no line runs beside another for long, and that the lights look like things and not like noise, is seen on the sheets and not tested. If check 1 cannot be met with lights that look right, keep the look, and give the figures you reached and why.

For the report and not a check: the share of the hillside under 8 of 255 at second 11, before and after, at 0.7 and 1.

### Draw and report

In `docs/reports/DR-21/`, in place of the trial's sheets (keep `1-hillside-second-11-large.jpg` and `SOURCES.md`): the hillside before and after, versions 1 and 3, at 0.7 and 1, seconds 8, 9.5, 11 and 23; the sunset and the field the same way, version 1; upright; the dim room; the closed eyes. At most six sheets. And 6 seconds of the hillside from second 7 at 0.7, made into a clip in `out/` and watched frame by frame: do the lights and the lines drift, or do they flicker and jump? Write its flash count down.

The report gets a part "What was built": each check with its figure, what is still not good, and the seconds of each new test. Then merge the session branch, push once, read the CI run on your head, and stop.
