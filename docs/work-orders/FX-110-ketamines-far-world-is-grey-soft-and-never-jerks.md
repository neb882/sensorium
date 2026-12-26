# FX-110: ketamine's far world is grey and soft, and its places glide

> **Status 2026-12-26:** built in two rounds, reviewed and merged. Left: in the endless dark at its farthest the world on an upright picture is too small to be told (its size and its doubled copies, not the blur); outdoors the place of lights is mostly empty black; with the eyes shut by the button at 0.4 the picture is wholly black.

**Branch:** `dr-20-ketamine`, on which the look was done: the same session goes on with it, since its trials and its tools are there. **For:** a builder in a cloud session, on Opus 5.6. **Budget:** four hours. Commit after each step.

## Decides

Four of the five findings of `docs/reports/DR-20/ketamine.md`. Read that report and open its pictures first. The main session looked at them and agrees.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | The hall and the floating dark move in jerks, 5 new pictures a second at 1 | The place glides. The world inside it still sticks, as the sources have it |
| 2 | The world at the hall's end, and in the endless dark, is a crisp photograph in full colour, stuck on a grey, dim place. It gets sharper as the level rises | It is muted and soft, and more so toward 1. What it is can still be told |
| 3 | The hall is one picture in every version that has it. Versions 0 and 9 cannot be told apart | Three halls, each version with a sway of its own |
| 4 | At 0.3 and 0.4 the endless dark begins as a dirty smudge in one corner | A soft dark comes in from all sides at once |

The owner's words that this is for: "Feel free to mess with all profiles as you see fit". They have said nothing on this look. The bar is grey, soft, hazy, slowed, trails, disconnection, slow swings (`docs/PLAN.md`). Every value here is guessed and nobody has rated it.

The place of lights (versions 1 and 3) stays as it is. The finding on it, the empty black outdoors, is not in this order.

## Files

May touch:

- `web/profiles/ketamine-draft.json`: the order of `effects`, the values this order names, `choices`, and the `source` notes and `about` that they make untrue
- `web/effects/receding.js`, `web/effects/adrift.js`
- `web/tests/receding.test.mjs`, `web/tests/adrift.test.mjs`; `web/tests/hanging-lights.test.mjs` and the other tests that read the draft (`grep -l ketamine web/tests/*.mjs tests/*.py`: some name it as `${name}-draft`), only where they name a value, a place in the list or a version that this order moves, and the count of wraps and meetings in test 8 of `receding`. `adrift.test.mjs` holds the first points of the option's curve. Say in the report which, and why each still proves what it did
- `docs/EFFECTS.md` (`receding`, `adrift`), `docs/PROFILES.md` (the paragraph on the choices of ketamine, the table of spreads), `docs/page/prototypes.md` (the row of `receding`: the seed moves it too now), `docs/page/versions.md` (the ketamine draft has two choices), `README.md`, only what this makes untrue
- `web/profiles/previews/ketamine-draft.jpg` by `node tools/page_previews.mjs ketamine-draft`, `web/share.jpg` by `node tools/share_card.mjs`
- `docs/reports/FX-110.md` and its folder

May not touch: `hanging-lights.js`, `visual-acuity-suppression.js`, `colour-suppression.js`, `frame-rate-suppression.js`, `corridor.js`, `web/lib/`, `web/app.js`, the closed list, the sound list, the other drafts, `web/tests/rate-set-*`, `tools/ci_seconds.json`, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If one of them must change, stop and say which.

## Do

1. **The place glides.** `frame-rate-suppression` moves to just before `receding`, as in `docs/reports/DR-20/ketamine/trial-2.diff`. Its values stay.
2. **The far world.** `visual-acuity-suppression` moves to just after `adrift`, as in `trial-1.diff`. Trial 1 was not enough: the world was still easily read. So give the hall and the endless dark a wider blur as well as more grey:
   - The draft's own `greyness` of `colour-suppression` and `blur` of `visual-acuity-suppression` take the new values. Start from a grey of 0.3 at 0.5, 0.5 at 0.7 and 0.78 at 1, and from a blur half as wide again as today's from 0.5 up, and turn both until check 2 holds. The order's reader drew these at 1: the colour came to 7.5 and 11.5 and the steps to 3.6 and 2.3. With 0.65 the colour was 9.5 and 14.7.
   - The option `lights` of the choice `place` sets `blur` to today's curve. It sets `greyness` already.
   - The blur now falls on the hall too. If its walls lose their grain, less blur and more grey is the better trade: look at both.
   - The report tells of an early version that was too grey at 1 (`docs/reports/PR-01.md`). It had no hall. Keep enough colour that the red chair is still told from the curtains by its colour.
3. **Three halls.** A second choice in the draft, `vault`, with three options of near equal share: `arches` (the hall as it is), `bore` (a bare round tunnel) and `beams` (a flat ceiling on shallow columns). Start from the values under finding 3 of the report. A choice is dealt by its own name, so `place` does not move. It sets `ribs`, `round`, `soft`, `walls` and `pace` of `receding`, and no strength. In both new halls a curved line of the world's reflection stays on the floor, which reads as a drawn ring: mend it or find values without it.
   Then `receding` takes the seed it is given: the phases of its tilt and its drift hang on it. The periods and the sizes stay. The seed 0 keeps today's phases, for the effect drawn without a version. No version on the page has the seed 0, version 0 included, so its sway changes too, and that is meant.
   At `beams`' pace of 0.12 a row passes in 8 seconds, so test 8 of `receding.test.mjs` finds 21 wraps in 3 minutes where it asks for 53. Let what it asks for go by the pace, or draw a longer stretch. The test still has to fail where the count of rows jumps.
4. **The first of the dark.** In `adrift`, below `CLOSES` of `distance`, the dark's edge is even at first and torn only as it closes: the tear's part grows with `uGone`. At and above `CLOSES` every pixel is as today. In the draft, the option `adrift` starts `distance` later, at 0.3, and reaches the same 0.35 at 0.5. The corners are never lit quite alike, since the dim clouds light them too: that stays.
5. **Draw the two pictures of the draft again** (the button's and the shared card's) and look at them at full size.

Moving entries deals every version anew: which clouds and shapes it has, and the spreads of the haze and of the held frames. That is allowed. To compare one step with today, draw with `docs/reports/DR-19/lsd/look.mjs --seeds-of` a copy of today's draft. That flag pins the seeds and not the spreads, so take `spread` out of `visual-haze.density` and `frame-rate-suppression.hold` in both copies.

## Done when

Drawn with `look.mjs` as the report did, blinks off unless said. The figures under "today" are the report's.

1. **The place glides.** Room, 14 to 18 s at 24 a second, 640 wide, version 0: all 96 frames are new, at 0.7 and at 1 (25 and 20 today). A test in `receding.test.mjs` or `adrift.test.mjs`, on the draft's own order: with a still picture at 1, every frame of a second at 24 a second differs from the one before in the hall and in the endless dark. Break: put `frame-rate-suppression` back.
2. **The far world.** In the world's window of the hall (960 by 540, x 310 to 670, y 190 to 375, version 0, 22 s, level 1), on `web/scenes/dream/street.jpg` and `web/scenes/dream/living-room.jpg`. The colour is the largest channel less the smallest, the mean over the window. The step is the mean difference in lightness from a pixel to the next one to its right:

   | | Colour today | Trial 1 | Hold it to | Step from pixel to pixel today | Trial 1 | Hold it to |
   |---|---|---|---|---|---|---|
   | Street | 16.0 | 9.8 | 4 to 8 | 9.0 | 5.9 | under 4.5 |
   | Living room | 24.8 | 15.2 | 6 to 12 | 4.1 | 3.1 | under 2.6 |

   At 0.7 both fall too, by at least a quarter. At second 22 the step of the world does not rise from 0.5 to 0.7 to 1, in pixels of the frame and with nothing resampled, in a window that is the same share of the scene at each level (the scene is 0.80, 0.66 and 0.43 of the frame there). Today it rises: 7.95, 7.99, 9.48 on the street and 3.13, 3.25, 4.20 in the living room. The bars are guessed. If the world cannot be told at a bar, stop short of it and say where.
   A stranger could still say what the world is: a street, a sitting room, a bedroom. Say so frame by frame, and show the sheet.
3. **Three halls.** Version 0 has `arches`, 5, 8, 9 and 11 have `beams`, and 14 is the first hall with `bore` (3, 6 and 10 are dealt it and end elsewhere), if the choice is named `vault` and its shares are near equal. The sheet shows 0, 14 and 5 on the room at 0.7 and 1, 15 s, and beside them 8 and 9, which share a hall and differ by their sway.
   A test draws the three options at one seed, one second and one picture, and any two differ by more than a bar that you set from what you measure, at no more than half of the least difference you find. Break: give two options the same values. Another test: the same `values`, seconds and picture with two seeds give two pictures. Break: leave the seed out. That the seed 0 gives what the effect gives today, to the byte, is shown once in the report, against today's module from git, since no test in the tree could hold it.
   Nothing in the hall jumps in the first three minutes in any of the three halls: test 8 of `receding.test.mjs`, for all three options, at 0.5 and 1.
4. **The first of the dark.** For each corner's square of 90 pixels (of a frame 960 wide) take its mean level as a share of the same square's with `distance` of `adrift` at `[[0, 0]]`.
   - The room, 15 s, versions 2, 4, 6, 7 and 10, at 0.35: the four shares lie within 0.08 of one another and none is under 0.9. The reader's try gave 0.03 and 0.97, and the torn dark of today 0.13 and 0.87.
   - At 0.4 and 0.45: written down beside today's, with a sheet, and no bar. The clouds alone part the corners by up to 0.4 there.
   - A test in `adrift.test.mjs`: a plain grey picture at `distance` 0.1 over eight seeds, in linear light: the shares lie within 0.2 of one another (0.11 in the try, 0.40 today). Break: give the tear its whole part from the start.
   - At `distance` 0.35, 0.72 and 1 the frames are today's to the byte.
5. **The place of lights is as it was.** Versions 1 and 3 as they are, room and hillside, at 0.5 and 1, seconds 8, 15 and 22, with `--seeds-of` today's draft and the two spreads out of both: the mean difference is under 0.3 of 255 (0.00 to 0.12 in the reader's try). With the spreads in, a version's haze and held frames differ a little from today's: say by how much for versions 1 and 3.
6. **Nothing falls back.** No strength is weaker at any step of 0.05 from 0.5 to 1 in any option of either choice. At intensity 0 versions 0 to 11 give the input itself.
7. **The time of a frame** at 1, versions 0, 1 and 2, is within a tenth of today's, both measured in the same hour. The flash count of `play:hillside`, versions 0 to 2 at 1, is written down. There is no limit to meet.
8. **What a visitor sees.** A sheet before and after of the room, the street, the living room and the hillside at 0.5, 0.7, 0.85 and 1, versions 0, 2 and 9. Two short clips of the hall, before and after, 6 seconds at 24 a second on the room at 1, version 0, by `tools/page_clip.mjs` into `out/` (not committed), and rows of pixels over time in the report.
9. **The tests that read the draft or these two effects pass,** in CI's browser, and the quick Python tests of `CLAUDE.md`. Each new test passes on a machine six times slower and uses a light profile or the effect alone where it can.
10. **CI on your branch passed,** read by you on your head commit, after merging the session branch.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-110.md`. Say what got worse, first. Do not say whether anything is like the real thing.

## Round 2 (2026-12-26)

The main session read the report and the diff, looked at every sheet, and had the branch reviewed. The four findings are met on wide pictures, and nothing drawn is broken. Six things are left. Merge the session branch first: FX-105 is on it.

**May touch as well:** `web/app.js` (the version line only), `web/lib/profile.js` (only if the version line needs it), `web/effects/visual-acuity-suppression.js`, `sensorium/effects/visual_acuity_suppression.py`, their tests (`web/tests/acuity.test.mjs`, `web/tests/blur.test.mjs`, `tests/test_visual_acuity_suppression.py`), `web/tests/versions.test.mjs`, `web/effects.json` by its command, and the paragraph on that effect in `docs/EFFECTS.md`.

| # | What a visitor sees at 884afa3 | Do |
|---|---|---|
| 1 | On a picture held upright, near the top, the world in the endless dark and in the bare tunnel is a pale smudge. At 390 by 844, level 1, second 15, versions 2 and 14, `web/scenes/dream/living-room.jpg`: before this order one saw a lamp and a sofa. The blur is a part of the height, and in an upright picture the world is as wide as the width lets it be | The blur of `visual-acuity-suppression` is a part of the shorter side, in Python and on the page, as `drifting` and `chromatic-aberration` have it since FX-108. In a picture no taller than wide every byte stays, and no hash in `tests/golden/` moves. The deliriants draft has the effect too, and its upright pictures get clearer: that is meant. Say so in the parameter's text. `visual-acuity-enhancement` borrows nothing of this: leave it |
| 2 | "What am I seeing" says "place: adrift; vault: arches" in two versions of three, and there is no hall in them | The line leaves out a choice that changes nothing in this version: where every effect that any of its options sets is off at every level of the version as dealt. By that rule, and not by the names `vault` and `place`. The other drafts' lines stay as they are: show the lines of versions 0 to 20 of all five drafts, before and after |
| 3 | Nothing yet. No test holds the grey, soft far world. With `visual-acuity-suppression` back before the places, `greyness` back at 0.35, `blur` back at 0.0135, or the `blur` of `lights` taken out, everything passes | Tests on the draft's own order and values, without the blinks and on a small picture: the colour and the step of the world's window at 0.5 and 1 in the hall, and that the place of lights has its own blur. Each of the four breaks fails one |
| 4 | Nothing yet. `beams` with the floor's old mirror (`n = outward(q)`) passes test 13, since at 0.91 the mirrored vault lies just off the frame. At 0.97 it draws a ring that rises 14 levels over the row above, against about 1 | Test 13 looks at `beams` at a `distance` of 0.97 as well |
| 5 | In the bare tunnel the first touch of the slider `ribs` draws broken rings of light: at 0.05, version 14 | A column fades in by how much of a pixel its lit edge covers, or by any way that leaves no broken line between 0 and the first whole column. At 1 and at the draft's three values the frames stay as they are, to the byte. If that cannot be had in an hour, leave it and say so |
| 6 | The `source` of `adrift` says "about half of the versions" | A third |

Not held by any test either, and worth one where it costs little: `vaulted` always 0, and the floor's fade at `ribs` 1 (both change the arches); one swing of four moved by the seed; the drift without its seed; the tear growing by `uGone` and not by its square. Say which are held now and which are left.

**Left alone:** the pale streak on the floor at the left foot of the wall on the hillside; the clouds of the endless dark, which are violet and blue; the pictures of the README, which the main session draws again once the other drafts are merged.

**Done when:**

1. At 390 by 844 and at 540 by 960, level 1, seconds 15 and 22, versions 0, 2 and 14, on the living room, the street and the bedroom: a sheet of today's page, 884afa3 and this round, and a line for each on whether a stranger could say what the world is. If one still cannot be told, say which, and what blur would do it. Wide pictures of the hall and the endless dark at 0.5, 0.7 and 1: the same bytes as at 884afa3.
2. The preview and the shared card are drawn again only if their bytes would change.
3. Each new test is broken once to see it fail, passes on a machine six times slower, and has its seconds in the report.
4. The tests that read the draft, the deliriants draft or the effect pass in CI's browser, the quick Python tests pass, and CI passed on your head commit.

The report gets a section "Round 2". What got worse comes first.
