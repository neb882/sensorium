# DR-21: ketamine's place of lights, where the picture has a large sky

> **Status 2026-12-26:** written by the main session from a look at eight versions, read twice and mended.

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
