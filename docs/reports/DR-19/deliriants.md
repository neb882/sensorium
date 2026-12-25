# DR-19: a fresh look at the deliriants

Made by a builder on 2026-12-25 for `docs/work-orders/DR-19-a-fresh-look-at-three-drafts.md`. Nothing on the page changes by it: the two trials are kept as diffs. The frames were looked at before the draft's file, the references and the open lists were read. What is called weak here is one reader's eye on the frames the page draws. It is no evidence of what the state is like, and nobody has rated any of it.

**In one paragraph.** Behind the lids the draft is a clear, ordinary, slightly wrong place with somebody in it. With the eyes open the same people are often see-through, flat pages lie across open ground, a grey head and shoulders stands in the sky, and everything but the people is out of focus. The owner's word is that things look and feel like reality. The first four findings are where they do not.

## What was drawn

All with `CHROMIUM_HEADLESS_SHELL=playwright node docs/work-orders/DR-19/look.mjs OUT --profile deliriants-draft …`, whole courses, no `--fresh`, 960 by 540 unless said.

| What | Options | Looked at |
|---|---|---|
| Versions | `--scenes hillside,room --levels 1 --versions 0-7 --seconds 3,8,15,22,27` | 16 courses |
| Levels | `--scenes hillside,room,moss --levels 0.3,0.7,0.85,1 --versions 0,1 --seconds 15` | 24 courses |
| Other scenes | `--scenes web/scenes/dream/street.jpg,DIM --levels 0.7,1 --versions 0,1 --seconds 8,15,22` | 8 courses |
| Eyes shut | `--scenes hillside --levels 1 --versions 0-3 --shut 14 --seconds 14.5,16,20,26` | 4 courses |
| Motion | `--scenes play:hillside --levels 1 --versions 0,1 --seconds 12 --run 6` | 146 frames |
| Large | `--levels 0.7,1 --versions 0 --seconds 15`, hillside with `--width 1280 --height 720`, room with `--width 390 --height 844` | 4 courses |
| A walker | `--scenes room --levels 1`, version 7 with `--seconds 19.5 --run 4`, version 3 with `--seconds 6 --run 5` | 110 frames |

DIM is `room()` of `tools/scenes.py` through its own `dimmed(…, 0.12)`, made 1280 by 720. Not every frame was opened at full size: the frames at 3 and 27 seconds of versions 1 to 7, and some at 0.3 and 0.85, were seen on the sheets only.

**Beside the page's own save.** The room as a 30-second clip at 12 frames a second, saved by `tools/page_clip.mjs --rise 10 --fall 10` at level 1, version 0, agrees with `look.mjs`: the same page, the same spider and cockroach in the same places. The mean difference is 1.2 levels at 3 seconds, 1.4 at 8, 2.1 at 15 and 3.1 at 22. What differs is how the mirror's frame is bent, and at 22 seconds where the grey head and shoulders stands. `look.mjs` draws fewer frames, so what depends on the frames before can fall otherwise. Sheet: `page-save.jpg`. The tool had no fault that needed mending.

Sheets of the whole: `versions.jpg` (all eight at 15 seconds) and `levels.jpg`.

## The five findings, worst first

### 1. At the level the page opens on, nearly everybody is see-through

- **Seen.** A person stands in the room and the room shows through: the luggage rack through the back, a spider through the chest, and over the street's low sun a flat grey disc where the head is. A stranger would say it is a double exposure.
- **Where.** Version 1, 15 seconds, level 0.7, in all four scenes drawn: hillside, room, moss, street. The dim room too. Coming down from 1, at 22 seconds: versions 2, 6 and 7, hillside and room.
- **How often.** By the draft's curve and the effect's own sum, 0.90 of the people on at 0.7 are under 0.95 solid, and their mean is 0.75. At 0.85 it is 0.43 of them, at 0.9 it is 0.27, at 1 nobody.
- **Cause.** `bodyOf` in `web/effects/apparitions.js` draws a person at 0.5 to 1 of solid as `people` rises, and the draft's `people` goes from 0 at 0.5 to 1 at 1. So the slider makes people fainter as well as fewer. With the share taken out (trial 1) the same people in the same frames are solid. Its comment and FX-93's order call that rise a guess.
- **What the sources say.** `docs/research/things-that-are-not-there.md`: no account calls a handled thing, a pet or an object see-through. `docs/research/people-who-are-not-there.md`: most replications of ordinary people are half see-through. The owner's word of 2026-12-24 is that things look and feel like real life.
- **Worth doing.** Trial 1. The slider then says how many people come, and each is whole.

### 2. Pages, a plate and a line-drawn face lie flat across open ground

- **Seen.** On the page's own hillside clip a rectangle of pinkish cloud with a thin black border hangs over the slope, the trees showing through. Elsewhere rows of small marks and an empty table run over the slope, the road and the cars. The drawn face is mostly lost against what is behind it: what is left is an arc of dashes over the blind, or a loose white thread over the armchair, which reads as a scratch.
- **Where.** Clip: version 1, 14 to 18 seconds, level 1 (the plate); version 0, 13 to 18 (a sheet, its writing and the face). Street: version 0, 15 and 22 seconds, 0.7 and 1. Hillside: version 2, 15 (a pale sheet), version 6, 15 (table and face). Room: the second page runs over the curtain and the mirror in every version.
- **How often.** Marks or a sheet on open ground in 8 of 8 versions on the hillside, and in every version drawn on moss and street. A piece of the face in 8 of 8 in the room.
- **Cause.** `projections`. With `panels` at 0 the plate is gone, with `drawing` at 0 the arc and the thread are gone. FX-71 meant a page without a wall to be marks alone. The test of a wall is a cost of 0.56, which counts a place's brightness as well as its roughness. The clip's slope costs 0.49 to 0.56 and passes for a wall, so its pages get paper; the still's costs 0.55 to 0.58.
- **New beside FX-71 and DR-11.** They kept something on ground with no wall because the scene was otherwise empty. Now people, chairs and changed things come there.
- **Worth doing.** Trial 2: nothing is laid where there is no wall.

### 3. The same grey head and shoulders stands in the sky

- **Seen.** A round head on a dome, flat, see-through, with hard edges and the sky through it. It looks like a board-game piece or a stain. It is wider than it should be for a person at that distance, and it is the same shape each time. In the room it lies in the mirror, on the chair's seat, or over the back of the chair. As the man of version 7 walks past the mirror it is painted over his jumper, although he is nearer.
- **Where.** Hillside, level 1: versions 1, 2, 4, 5, 6 and 7 at 15 seconds; 0, 2, 3, 4, 5 and 7 at 22. Level 0.85, version 0, 15. On the clip it goes from the left of the sky and comes back on the right (version 0, 14.7 and 16 seconds). Room: version 2, 15; over the man, version 7, 22 to 22.8.
- **How often.** 8 of 8 versions on the hillside, in 12 of the 16 frames at 15 and 22 seconds.
- **Cause.** `peripheral-information-misinterpretation`: with `amount` at 0 it is gone from the same frames (`finding-3-shape-in-the-sky.jpg`). It darkens the scene by a shape of its own code and is drawn after the people.
- **Worth doing.** FX-95 took this effect's spider out because it read as a drawing laid on the picture beside the real-looking ones. The head and shoulders now has the same fault beside the people of FX-93. Either `amount` goes to 0, or the thing at the edge becomes one of those people in deep shade, half hidden behind the dark thing and drawn before anybody near.

### 4. The walking man comes apart between two steps

- **Seen.** For a frame or two at a time a hand turns to ragged strips, a second hand shows at the thigh, holes open in the trouser leg, and crumbs of cloth hang beside it. At 960 by 540 it can be seen without enlarging.
- **Where.** The man in the blue jumper, room, level 1: version 7 at 21.2, 21.3, 21.8 and 22.0 seconds; version 3, behind the lids, at 7.3, 8.3, 8.6 and 9.9. On the hillside too: version 7, 22.
- **How often.** Plain in 4 of 24 frames of one walk and about 5 of 36 of the other, always where an arm passes the body. The woman in the cardigan (clip, version 0, 16 to 18 seconds) shows it far less. The other four walkers were not gone through frame by frame.
- **Cause.** The step between two pictures of the walk in `web/lib/people.js`, which moves each point along its way. With the nearest picture drawn alone (`uBetween` rounded, for walks only) the same frames are whole: middle row of `finding-4-torn-walker.jpg`, drawn with trial 1 as well, so he is solid there.
- **Worth doing.** Where the two pictures disagree near an arm, take one picture for the whole arm, or have more pictures of the walk made. The nearest picture alone is a cheap stop-gap: 12 pictures a stride of 1.07 seconds, so about 11 a second. How that looks at 60 frames a second was not seen.

### 5. With the eyes open the place goes out of focus, and the people do not

- **Seen.** From about 10 seconds the whole scene is soft, like a photograph taken out of focus, while the people, the chair, the writing and the insects on it stay sharp and look cut out. After a blink, behind the lids, the same place is crisp. So the dream is clearer than the room. The change that ought to be found, a bent chair or curtain, is hard to read.
- **Where.** Every version and scene at 0.85 and 1. Plainest: version 1, hillside and room, 22 seconds, beside 8 seconds of the same course.
- **How much.** Fine detail (the mean step from a pixel to its neighbours, by the Laplacian): hillside 20.6 in the input, 3.3 at 22 seconds, 10.3 with the blur off, 16.2 behind the lids. Room: 2.7, 4.7 with the blur off, 5.0 behind the lids.
- **Cause.** `visual-acuity-suppression`, `blur` 0.015 of the height at 1. With it at 0 the walker stands in the room and the bent chair reads as a bent chair (`finding-5-soft.jpg`).
- **Worth doing, and the owner's to say.** Poor sight is in `docs/SUBSTANCES.md` and in both reference rooms, so it should not go. But "vivid" is the later word. A first try: about 0.005 at the top in the middle of the view, the rest at the edges, held there from 0.5 up so that nothing weakens.

**Is each level a step?** 0.3 to 0.7 is a large one (8 to 16 levels of mean difference). 0.7 to 0.85 is 3 to 6 and 0.85 to 1 is 2 to 3. With nobody there, version 0 of the room is nearly one picture at 0.7, 0.85 and 1. What sets them apart now is mostly how solid the person is.

**Do versions differ?** Yes: who comes, where, the chair, the changed things. Closed eyes give four different places. But versions 0, 1 and 6 all show the woman in the green jumper from behind at 8 seconds.

## The two trials

Both are small changes to an effect, not to the draft. They are independent and both apply to this branch's head.

### Trial 1: people are whole (`trial-1.diff`, `trial-1.jpg`)

`bodyOf` loses its half: a person is there or not. Drawn before and after at the same frames: street, room and moss at 0.7, hillside and room at 1.

What got worse:

- As the level falls somebody can vanish with the eyes open. In version 7 on the hillside the woman is whole at 22.9 seconds and gone at 23.1. Before, she thinned out over seconds. An order should let who is there be decided behind a blink, as it is for those who come and go now, or by the walk out of the frame.
- At a level held still, those whose share is under a tenth are still see-through: about 1 in 10 of the people on at 0.7, by the same sum.
- The torn walker of finding 4 is plainer when he is solid (`trial-1.jpg`, fourth row, right).
- A dark person over a bright place is a heavier thing at 0.7 than before. That is the point of it, and it is the owner's to like.

### Trial 2: nothing where there is no wall (`trial-2.diff`, `trial-2.jpg`)

A page or the drawing is left out where its place is rougher than 0.3, roughness being the cost without its share for light. A first version cut on the whole cost at 0.5. It cleared the street and left the plate on the clip, so it was dropped. Roughness separates what was measured, over versions 0 to 3 (0 and 1 for the clip):

| Place of the first page | Roughness |
|---|---|
| The dim room's wall | 0.02 to 0.03 |
| The room's wall | 0.16 to 0.18 |
| The hillside clip | 0.47 to 0.48 |
| The hillside still | 0.53 to 0.56 |
| The street | 0.55 to 0.59 |

The room keeps its page on the wall and loses the one over the curtain and mirror.

What got worse:

- Moss and open ground have less on them. Version 0 on moss at 15 seconds has only its bent ground. Writing is among the commoner things in replications (16 of 168 works), and outdoors there is none.
- The room keeps the arc of the drawn face (its place measures 0.27 to 0.29) and the writing that runs on over the chair. Those need the thing in front to be known, or the drawing taken out.

### What they cost

| | Milliseconds in the middle, hillside | Room | Most flashes in a second, clip version 0 | Version 1 |
|---|---|---|---|---|
| As it is | 392, 399 | 560, 548 | 1.0 | 1.0 |
| Trial 1 | 393, 386 | 553, 543 | 1.0 | 1.0 |
| Trial 2 | 363, 364 | 534, 529 | 1.0 | 1.0 |

Milliseconds are in software, version 7, level 1, `--seconds 20 --fresh 1 --fps 24`, each run alone and twice; the two runs are given. Flashes are of the six seconds, by `uv run sensorium flash DIR --fps 12`.

## What is good and must not be lost

- **The dream behind the lids.** The car park, the street at dusk, the corridor and the living room are vivid and ordinary, with somebody in them who has not noticed anything: `good-the-dream.jpg` (hillside, level 1, `--shut 14`, versions 0 to 2 at 20 seconds; the clip, version 1, 12 seconds). It starts from the viewer's own place, clear and sometimes turned about, and then moves on.
- **The people when they are solid.** Seen from behind or the side, lit by the room, busy with nothing. Two dark ones side by side, version 5, room, 22 seconds; the woman by the window, version 3, 22: `good-the-room.jpg`. Their walk has weight.
- **Things that changed unnoticed.** The bent curtain, the chair that was not there, the window and door of the dim room out of true.
- **Writing on a real wall.** In the dim room the page and the plate look hung there: `good-the-room.jpg`, last frame.
- **The insects.** Of natural size for the most part, with bodies and shadows, on calm places only.
- Nothing seen was from a horror film.

## What was not seen

A graphics card, a phone, the page playing at its own rate, and a clip with sound: everything was drawn in software, silent. No video but the page's own hillside clip was tried, and none with a person in it. Trial 1 and trial 2 were not drawn together, and the page's tests were not run on either.
