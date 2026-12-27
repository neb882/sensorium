# DR-26: Pale walls carry the pattern

> **Status 2026-12-27:** built (branch `dr-26`, b7e21f9), not merged: in a moving picture the pattern jumps. The second round, at the end, mends that.

**Branch:** `dr-26`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session. Every constant is guessed, from one set of pictures. Nobody has rated the result.

## What a visitor sees today

In the LSD and psilocybin drafts white doors, pale cupboards and the lamp-lit part of a wall are bare. The darker part of the same wall is covered. Under psilocybin a covered warm wall also turns orange.

## The cause

1. `standing()` in `web/effects/surface-relief.js` takes a plain place 1.3 to 1.6 times as light as the lower half of the frame for a sky. A guess that the frame is a room lifts this, but it asks for four things at once. The tiles of `web/effects/surface-geometry.js` have their own limit and no such guess.
2. `ceiling` is 0.7 in both drafts, so the pattern is gone at a lightness of 0.82. White walls lie at 0.75 to 0.91.
3. The relief is made 35% more vivid than its surface. That is the orange.

## What the trial does

`git apply docs/work-orders/DR-26/trial.diff` (made at 2543451) brings the code and its tests, no documents. Mend what a check or your eye finds wrong.

**`web/lib/frame.js`** guesses whether the frame is a room, from one sum. It starts from how light the plain part of the top edge is beside the lightest things in the frame, and adds twice how cool that part is. Three things are taken away:

- of what is as light as the top edge and joined to it, the share in the lower half;
- 0.3 times the same share of all that is as light;
- twice how much the colour of light plain places differs along a row.

Up to 0.5 the frame is a room, from 0.68 it is none. A frame with no plain top edge is none, nor is one over ground as rough as moss. In a room the pattern fades from a lightness of 0.84 to 0.92 in place of `ceiling`, or from 0.93 to 0.99 where much of the frame is as white as a lamp.

**`web/lib/walls.js`** judges each place in a room.

- A window with a sky in it keeps `ceiling` and takes 0.3 of the pattern. It is cooler than the wall and than grey, its green is no weaker than its red, it is lighter than the floor, and it is not low in the frame. Daylight on a wall beside lamplight is lilac, so it stays a wall.
- Ridges on a pale wall are as strong as on a mid-grey one.
- The pattern stays 0.017 of the height clear of the outlines of pale things.

**`web/effects/surface-relief.js`:** in a room the 35% goes. LSD keeps 0.17 times `tint`, since its lines of colour draw a wall toward grey. DMT's walls change too, as meant.

## Figures

The ridges alone, at 0.5, version 0, second 12, 640 pixels wide: the share of the marked walls whose light moves by over 3 levels, and the mean change of light in levels.

| Picture | LSD today | LSD trial | Psilocybin today | Psilocybin trial |
|---|---|---|---|---|
| `web/scenes/room.jpg` | 59%, 7.8 | 88%, 13.1 | 43%, 4.5 | 73%, 6.8 |
| `dream/living-room.jpg` | 47%, 6.4 | 82%, 11.8 | 53%, 4.5 | 65%, 5.6 |
| `dream/corridor.jpg` | 40%, 5.7 | 72%, 9.5 | 36%, 3.9 | 59%, 5.7 |
| `dream/kitchen.jpg` | 35%, 5.0 | 80%, 11.7 | 47%, 5.5 | 70%, 8.0 |
| `dream/stairs.jpg` | 28%, 3.8 | 43%, 5.2 | 26%, 2.3 | 64%, 5.7 |
| room-white-doors | 0%, 0.0 | 87%, 13.2 | 0%, 0.0 | 71%, 6.6 |
| sky-wide-window, its sky | 0%, 0.0 | 3%, 0.5 | 0%, 0.1 | 3%, 0.7 |

`docs/work-orders/DR-26/meas.mjs` gives these. Its head says how to call it and how to draw today's code. `marks.json` holds the marks. The last two pictures are not in the repository (`sources.txt`), and you do not need them.

- All 21 marked skies keep today's bytes at 0.5 and 1. The hillside, the moss and the street keep them in DMT too.
- Psilocybin's ridges raise red less blue on the kitchen's walls by 5.3 levels today, by 0.2 in the trial.
- Reads a pixel on `room.jpg` at 1 (`tools/count_reads.mjs`), today and trial: LSD 377.0 and 385.4, psilocybin 799.8 and 807.9, DMT 578.3 and 583.2.

## Checks

`web/tests/pale-walls.test.mjs` draws at 480 by 270 and second 2, with the drafts' values at 0.5 (the tiles at LSD's 1). Each check but the white wall's failed when its code was undone.
Two rules of the trial have no check yet: all 8 tests pass without them. Write one for each and break it once. They are the 0.3 of the pattern that a window takes (`1.0 - 0.7 * pane`, in both effects), which needs something with a grain behind blue glass, and "not low in the frame" (`down` in `windowAt`), which needs a floor lit by cool daylight.

| Check | Bound | Broken form that fails |
|---|---|---|
| Pale part of a drawn wall against its darker part | at least 0.5; no 40-pixel strip under 0.4 of the next | today's `ceiling`; no room; lilac daylight a window |
| Pale walls of the four photographs, levels of light | LSD 11.5, 10, 5.2, 9.6, 9; psilocybin 5.2, 4.7, 2.5, 6.5, 4.5 | no room |
| A lamp; a window with a white, blue, wide blue or grey sky | the lamp at most a half of the wall; a window at most a third | no window told |
| Ridges on walls of 180, 215, 235 against 120 | 0.75 to 1.25 | not held back |
| How far a white door's sides stray from their own step | 0.2, tiles 0.4 | outlines not kept clear |
| Warmth, (red - blue) / (red + green + blue) | moves by 0.005 | the 35% in a room; LSD's 0.17 left out |
| A white wall | light within 3 levels, red less blue within 1 | |
| Eight drawn skies, the hillside, the street | ridges 0.5 levels, guess 0.02 | every frame a room |
| A room slides past glass, and past a white wall | guess moves by 0.17 and 0.13 a frame | 48 by 32 places |
| Reads in one texel | 300 | lightness gathered in 3 texels |

**Outdoors the bytes stay today's.** "With corners 0 it draws the bytes" in `surface-relief.test.mjs` holds that for round ridges. For the rest compare the `sha1` that `meas.mjs` writes, for `hillside.jpg`, `photo.png` and `dream/street.jpg`: `--kinds relief-lsd,tiles-lsd,relief-dmt,whole-lsd,whole-psilocybin,whole-dmt --levels 0,0.5,1`.

Run `surface-geometry`, `cost`, `lead`, `first-paint`, `relief-slide`, `relief-slide-large`, `large-sky` and `settle` too.

**Older tests that held the opposite** are changed in the trial, in `surface-relief.test.mjs`: "a room is known by four things together", the bytes test (`dream/street.jpg` for `room.jpg`), and items 8 and 15 of the head.

**Look** at both whole drafts, today and trial, on the four rooms, the stairs, the street and the hillside. Between seconds 11 and 16 one version or another has its eyes closed.

`node docs/work-orders/DR-19/look.mjs OUT --profile lsd-draft --scenes PATHS --levels 0.5,1 --versions 0-2 --seconds 10,18`

Then `--scenes play:room --seconds 8 --run 3 --fps 24`: does a wall or the blind come or go at once? In the trial none did. This room shows no window.

## What still looks wrong

Items 1, 2, 3, 5 and 6 are accepted for now: do not tune the guess or the window rule for them. A rule that fits one more picture has so far lost another. Say in the report how they look. Mend anything else that you can without filling a sky.

1. **A large window behind a sheer curtain takes the pattern.** The curtain is a surface of the room, so this is let stand. On a second picture, a white room with a net curtain over half the frame, the whole window went from 3.0 levels to 9.5 under LSD (wall 13.9) and from 2.7 to 7.0 under psilocybin (wall 6.6), and the sky behind it from 0.0 to 4.0 and 2.4. There the guess is over 1.6, so the fade from 0.93 to 0.99 lets the sky through. In a slow pan past glass of (205, 239, 254), LSD at 0.5 moved the glass by 4 to 6 levels, and by 8 to 10 where it filled half the frame. The wall took 10 to 15. Today the glass takes 0 to 3. `blue` in `web/lib/walls.js` decides: it starts at a coolness of 0.15, and this glass is at 0.17. Tried in a copy: start at 0.12, measured from the mean of the ranks 0.05 to 0.25. No marked wall moved and the glass fell to 1 to 2 levels, but near half the frame the pattern then came nearly twice as fast, and on the net curtain it changed nothing.
2. **A grey sky in a wide window** takes 0.64 to 0.96 of what the wall takes, from 29% of the upper wall on.
3. **Blue-grey daylight on a small part of a warm wall** is taken for a window.
4. **LSD at 1:** in a white room tiles cover the doors' faces, in pale yellow, green and pink. In version 2 the middle of the bedroom's blind stays bare.
5. **`dream/stairs.jpg`** is half a room: the guess is 0.44 to 0.59, by the size drawn.
6. **`dream/shop.jpg`**, a front outdoors, is a room to the guess, so its bytes change.
7. **LSD warms a deep yellow wall** as much as today, and red things in a warm room are duller.

## Documents that hold the old rule

- `docs/EFFECTS.md`, both effects: "by four things together" and what follows.
- `docs/page/prototypes.md`, both rows.
- The comment above `SKY` in `surface-relief.js`.
- `skyOf` in `web/effects/insects.js` copies the old rule and names `GROUND`, which is gone. Only its comment changes.
- What `ceiling` says it `does` in `surface-relief.js`: in a room a `ceiling` under 0.84 changes nothing.

## Files you may change

The two effects, the comment in `web/effects/insects.js`, `web/lib/frame.js`, `web/lib/walls.js`, `web/first.js`, the two test files, `tools/ci_seconds.json` (`pale-walls` took 107 seconds), these documents and your report. No draft in `web/profiles/`.

## Not in this order

- The 35% outdoors. Taking it away changes every outdoor picture, and the owner decides.
- Evenly lit rooms without colour, whose wall is the lightest thing in them, and blue walls. Here they cannot be told from a sky. `dream/waiting-room.jpg` keeps its bytes, but for the whole DMT draft, where some pixels move by up to 2 levels.
- Skies that carry a pattern today: LSD's tiles at 1, and deep blue skies.
- Pale house fronts, and the guesses at a sky in other effects.

## The report

`docs/reports/DR-26.md`, at most two pages: what differs from the trial; the table for the repository's pictures, before and after, both drafts, 0.5 and 1, versions 0 to 2; the reads; how each test was broken; what looks wrong. Two sheets, each under 400,000 bytes, today beside new: the four rooms, and the hillside and the street.

## The second round: the guess is one, and it moves slowly

**For:** a builder on the main session's machine, from b7e21f9. The first round's look at still pictures stands. What follows was found by a reviewer in moving ones.

### The faults

1. **The pattern jumps.** Each frame is judged alone. A lamp, a rail or a door frame that crosses the top edge turns the guess over. In a clip of a bedroom it goes 1.00, 0.55, 0.08 in three frames and is back at 0.66 five frames later. The pattern of a whole wall goes with it. So does the colour of the whole picture, since the guess also takes the 35% away. On a clip of a laundry room at 0.5 the mean colour of the frame steps by 0.65 levels in one frame under LSD and by 0.63 under psilocybin. Today's steps there are 0.10 and 0.07.
2. **It is common.** Of the frames of six indoor clips, 14 to 44% have a guess under 0.9 and 4 to 23% one under 0.1.
3. **The two effects disagree.** The ridges ask the picture that the effects before them have drawn on, the tiles the frame as it came in. On one hall the ridges get 0.41 where the tiles get 1.00. What the ridges get also changes with the size drawn, so a phone and a computer differ.

### What to build

**One guess for a frame, made once.** It is made from the frame as it came in (`source`), at 240 rows whatever the size drawn, and both effects read it. It is made only when an effect asks for it, so a draft without the two effects pays nothing. `chain` in `web/lib/render.js` has the frame as it came in, and `lead` shows how a thing is shared by way of the renderer. The closed lists hold neither effect.

- **It hands out its maps too:** the light and the texture it was made from. The tiles take their wall (`wallSays`) from those and build no second look of their own. Only so do LSD's reads stay under their limit: a second look costs about 35 reads a pixel, and there are 3 to spare.
- **What concerns a room comes from it:** the guess (`a`), the wall, the floor's lightness in `windowAt`, and the outlines of pale things. Today the tiles look for doors in the ridged picture and take ridges for outlines.
- **What concerns a sky stays asked of the effect's own input:** `r`, `g` and `b` of `frameSays` wherever the frame is no room. The bytes outdoors depend on it.
- **An effect drawn by itself,** with nothing handed in, as many tests do, judges the frame by itself as today, does not ease, and holds no texture after the frame.

**It moves slowly.** Over a run the shared guess, all of it from 0 to 2, goes half of its way in a set time. It is taken as it is on a run's first frame, after a cut (`info.moved.cuts`), after a step of the time of 0 or less or of more than half a second. A frame drawn again (`info.repeat`), as when a clip is paused and the slider moved, keeps the guess it had. A change of the size drawn starts a new run and so takes the guess as it is: that is accepted.

**The set time is measured, not chosen,** from 0.25, 0.5, 1 and 2 seconds. Take the longest at which the pans below meet their bounds. If none does, keep 0.25, say what it gives, and stop there.

**Decided after the build: 0.5 seconds.** No time met all three bounds of the pans. The bound on the sky's share was wrong: a narrow strip of grey sky beside a wall is over it with no easing too, and item 2 above lets that stand. It is now 0.58. The wall may lose up to 4 levels. The sky a second later stays at 1.

The reviewer's tried mends are a start: `ease.diff` eases in each effect by itself, and `ease-and-source.diff` also asks the frame as it came in, twice, for 445.6 reads under LSD. `outlines-from-source.diff` does the outlines.

**Also mend** what a room does to the vividness in two documents, `docs/page/prototypes.md` ("no more vivid") and `docs/EFFECTS.md` ("do not make the surface more vivid"): LSD keeps a part through `tint` and DMT one through `dye`. And the comment in the tiles' `standing` pass that says the relief spares the pale walls of `room.jpg`.

### Checks

"Today" is a6f98c6. "The guess" is the one a frame is drawn with, and at most 1 is counted.

**The times, without drawing.** Play the six clips of `clips/indoor` named `eise-12`, `-13`, `-15`, `-1M`, `-7` and `-9` at their own rate through the guess alone, once, and keep each frame's guess and cuts. Work out the four times from that list with a script. Write down for each time, and for no easing at all:

- the largest change in one frame;
- the share of frames under 0.5;
- the mean distance of the guess from its own mean over the two seconds round it.

These decide nothing. If the last is still more than half of what it is with no easing, at the time the pans allow, say which two or three moments swing most. Do not tune the guess for them.

**The pans, drawn.** Two pictures of 960 by 270: `web/scenes/room.jpg` drawn at 480 by 270, and to its right a sky of `pale-walls.test.mjs`, once "a blue sky over a smooth pale street" and once "a grey sky over a smooth pale street". A window of 480 by 270 moves 5 pixels a frame at 30 frames a second, 96 frames, and then stands for 60. The ridges of LSD and of psilocybin at 0.5, version 0. The wall is the pale wall left of the chair, the sky what is in view above the street, 10 pixels clear of the seam. Both are the mean change of light in levels (`lit`).

| Check | Bound |
|---|---|
| The sky from frame 78 on, a second after it fills half the frame | at most 1 level over today's |
| The sky at every frame where at least 20 columns of it are in view | at most a third of what the wall has at frame 0 |
| The wall while it is in view | at most 2.5 levels under today's |

**The rest.**

| Check | Bound |
|---|---|
| Five stretches of clips at 30 frames a second (458 frames, `f/ra` to `f/re` in the reviewer's folder), LSD and psilocybin at 0.5, version 0, the effects up to the last of the two and no further: the largest step of the frame's mean red, green or blue, frames with a cut aside | at most 0.1 levels over today's |
| A lamp that is carried across the top edge of `room.jpg`, drawn so that the guess of the lone frames turns by over 0.3 in one | the guess of the run turns by no more than the set time gives for one frame |
| A repository picture whose guess for the ridges differs by over 0.1 between 480, 640, 960 and 1280 wide at b7e21f9, with what LSD draws before the ridges. `room.jpg` does not. Look for one, or draw one | the four differ by at most 0.05 |
| A run drawn again at another level, and a run that goes back a second | the first keeps the guess, the second takes the frame's own |
| Stills: the repository's pictures of `marks.json` | the guess within 0.02 of what the tiles have at b7e21f9 |
| The bytes outdoors | today's, as in the first round |
| Reads a pixel (`tools/count_reads.mjs`) | LSD under 413.6, psilocybin under 851, DMT under 634. Do not raise `MOST`: if one does not fit, stop and say so |
| Textures held after `dispose` | none |

`web/tests/pale-walls.test.mjs` gets all of these that need no clip. They hand the effects what a run hands them, or use a `Session`. Break each once. The probe of that file reads the output of any `frameSays`. Make it read the guess that is drawn with, or its older checks on rooms can no longer fail. Every older bound stays, and only the count of the guess's shaders may change.

Then look at two of the stretches as clips, today and new, at 0.5 and 1. Does a wall still come or go at once?

### Where things are

- The clips, public films of a house by a public service, are in `/home/user/sensorium/out/clips/indoor/`. They are looked at and never committed, nor is a frame of them.
- The reviewer's folder is named in your brief: its three diffs, `hx.mjs`, which plays the frames of a clip through a draft and reads the guess, the stretches in `f/`, and its sheets.

### Files you may change

Those of the first round, `web/lib/render.js`, a new module under `web/lib/` if you want one (then `web/first.js` by `node tools/first_visit.mjs --modules`), and `docs/page/` where it tells how a frame is drawn. No draft in `web/profiles/`.

### The report

Add a part to `docs/reports/DR-26.md`, at most a page: the four times and the one taken, the pans' figures, the reads, how each new test was broken, what still swings.
