# DR-26: Pale walls carry the pattern

> **Status 2026-12-27:** written, not started.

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
