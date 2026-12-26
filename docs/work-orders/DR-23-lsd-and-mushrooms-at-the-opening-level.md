# DR-23: LSD and mushrooms show what they are where the page opens

> **Status 2026-12-26:** steps 1 to 5 done, reviewed and merged (`docs/reports/DR-23.md`). Step 6 (the bare strips) written, not started.

**Branch:** `dr-23`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **Step 1 is built to last.** **Step 2 is a trial:** drawn and reported, and the main session chooses. Every figure here is guessed.

## Why

Three agents drew the five profiles as a first-time visitor sees them, and a fourth tried to refute what they said. For these two, this is what was left:

- **At 0.5, where both open, the eyes-open picture is nearly the photograph.** The two are hard to tell apart on the opening hillside: a grey hill with a faint texture, once slightly soft and once slightly sharp. The owner's word is that LSD's patterns are angular, electric and sharply defined and psilocybin's organic, round and earthy (`docs/PROGRESS.json`, 2026-12-24).
- **About one psilocybin course in seven never shows its closed-eye pattern at 0.5,** and one in four shows it only after second 18. Counted over 2,000 versions from the page's own schedule. It is the best part of the profile. LSD always shows it, but in one course in four only after second 18.
- **LSD's hillside at 1 is a tangle of fine lines,** with hexagons only in the corners. The room at 1 is good.

`DR-23/lsd-today.jpg` and `lsd-tried.jpg`, `psilocybin-today.jpg` and `psilocybin-tried.jpg` are the pairs the figures below come from: hillside and room, versions 12 and 13, at 0.5, second 17 (version 13 of psilocybin at 8 and 9). Look at them first.

## Step 1: the figures

Only these change. Everything else in an entry stays: its `spread`, `hears` and `waves`, and its place in the list.

**`web/profiles/lsd-draft.json`**

| Effect | Parameter | Today | New |
|---|---|---|---|
| `surface-relief` | `amount`, its curve | 0 to 0.12, 0.4 at 0.5, 0.6 at 0.75, 0.8 at 1 | 0 to 0.12, 0.7 at 0.5, 0.75 at 0.75, 0.8 at 1 |
| | `size` | 0.016 | 0.026 |
| | `texture` | 0.8 at 0, 0.7 at 0.5, 0.5 at 1 | `[[0, 0.2], [0.5, 0.2], [1, 0.45]]` |
| | `tint` | 0.3 at 0, 0.45 at 1 | `[[0, 0.6], [0.5, 0.6], [1, 0.45]]` |
| `surface-geometry` | `amount` | 0.5 at 0.5, 0.75 at 0.75, 1 at 1 | 0.3 at 0.5, 0.65 at 0.75, 1 at 1 |
| `chromatic-aberration` | `spread`, its curve | 0.008 at 0.5, 0.009 at 1 | 0.004 at 0.5, 0.007 at 1 |
| `colour-enhancement` | `vividness`, its curve | 1.0 at 0.5, 1.5 at 0.75, 2.0 at 1 | 1.4 at 0.5, 1.7 at 0.75, 2.0 at 1 |
| `blinks` | `first` | not set | 12, with a `spread` of 0.15 |

**`web/profiles/psilocybin-draft.json`**

| Effect | Parameter | Today | New |
|---|---|---|---|
| `surface-relief` | `amount`, its curve | 0.5 at 0.5, 0.8 at 0.75, 1 at 1 | 0.85 at 0.5, 0.9 at 0.75, 1 at 1 |
| | `texture` | 0.8 at 0, 0.75 at 0.5, 0.6 at 1 | 0.8 at 0, 0.6 from 0.5 |
| `colour-enhancement` | `vividness`, its curve | 1.0 at 0.5, 1.4 at 0.75, 1.9 at 1 | 1.4 at 0.5, 1.65 at 0.75, 1.95 at 1 |
| `blinks` | `first` | not set | 12, with a `spread` of 0.15 |

The tried LSD draft had `amount` flat at 0.7 from 0.5 up. Here it still climbs, so that no part of the top half stands still. From 0.5 to 1 the ridges on a plain wall get a little fainter all the same, by `texture`, since the tiles take their place there: that is meant.

**Two decisions this touches, and what they allow.**

- Each colour keeps its own hue with the eyes open (2026-12-06): the owner's word is that psychedelics do not change colours but make them stronger. `spare` was set at 0.85 so that a pale wall and a grey sky keep their colour, after a wall had turned pink. **So it stays at 0.85 in both.** The tried pictures have 0.65, and there the bedroom's bare wall came 6 to 10 levels nearer to pink by a measurement, though it did not look so. Report the mean colour of the wall (x 60 to 250, y 20 to 140 of `web/scenes/room.jpg` at 960 by 540) and of the hillside's sky at 0.5 and 1, today and new. With 0.85 the wall's strongest and weakest channel were found up to 4 levels further apart than today. If you find more than 5, lower `vividness` at 0.5 until it is not, and say so.
- The owner said of LSD's angular room and hillside that they seem fine (2026-12-24). So nothing of this goes on the live page before the owner has seen the pair. That is the main session's to do, not yours.

Done when:

| Check | How it is held |
|---|---|
| Every course at 0.5 and at 1 reaches the closed-eye pattern by second 18, in versions 0 to 255, for both | a test on the page's own `Schedule`, `closedness` and `firstStart` with the drafts' own figures, without a browser; it fails without `first` |
| No level loses against the one before it from 0.5 to 1 | `tests/test_profile.py` and `node tools/sweep.mjs lsd-draft` and `psilocybin-draft`: read the sheets, the step from 0.25 to 0.5 above all, since the new figures raise it |
| At 0.5, version 0, the two are told apart with the eyes open | a sheet for the report, and no test: LSD beside psilocybin on the hillside, the room, the street and the shop |
| The tests that hold the old figures | Two hold figures that `first` moves and are easy to miss: `web/tests/one-course.test.mjs` (`SHUT`, near line 21: by a count they become 3.0, 3.0, 3.0 for psilocybin and 2.75, 2.75, 2.75 for LSD) and `web/tests/press-lids.test.mjs` (`NEVER`, near 193: psilocybin's 15 becomes 0, and the comment near 154 turns false). The others by `grep -l 'lsd-draft\|psilocybin-draft' tests/*.py web/tests/*.mjs`, and those that name `lsd` or `psilocybin` in a list. `lsd-sharp`, `draft-lsd`, `draft-psilocybin`, `surface-relief`, `surface-geometry`, `tests/test_draft_bars.py` are the likely ones. Where a test holds a figure this order changes, it takes the new one, with the reason. Where one holds a **quality** (no more coloured edges than the scene, no beads on trunks, a ridge that does not flip), the draft must still pass it: report it if not, and do not move the limit |
| The documents | each changed entry's `source` says what was changed, why, and that it is guessed; `docs/PROFILES.md`'s table of spreads has the two new ones, and its two sentences that these drafts open on closed eyes (near lines 370 and 488) are put right |

**Draw** with `docs/work-orders/DR-19/look.mjs`, always with `--profile`, `--scenes`, `--versions` and `--levels`: `play:hillside`, `play:room`, and the photographs `web/scenes/dream/street.jpg` and `shop.jpg`; versions 0, 3 and 7; levels 0.25, 0.5, 0.75 and 1; `--seconds 10`, when the come-up is over and no version has blinked yet. And **in motion,** since all of this was judged from stills: 6 seconds of each profile at 0.5 on `play:hillside` with `--run 6`, at `--fps 24`, watched frame by frame. Say whether the ridges crawl, swim or shimmer. Count the flashes of both whole courses at 0.5 and 1 (`sensorium flash`), before and after. There is no limit to meet: count it and write it down.

**Commit and push step 1 by itself, and read its CI run.**

## Step 2, a trial: LSD on rough ground at 1

At 1 the ridges and the tiles stand in the same places at nearly the same scale, over ground full of twigs, and it reads as noise. On walls and furniture the same figures are good, so lowering either loses the inlaid tiles that `docs/PLAN.md` asks for. Tried and not enough: the ridges larger, the tiles at half, the fringe off, the sharpening off.

**Try that one pattern leads in each patch.** In a patch where the tiles stand, the ridges give way, and the other way round, with a soft border between, so that no place has both. The effects are `web/effects/surface-geometry.js` and `web/effects/surface-relief.js`. A second way is larger tiles where the ground is rough. Behind a parameter that is 0 today, and with the default every frame has today's bytes. **The two share nothing today:** the ridges are drawn first, then the tiles, each with patches from its own seed. For this trial you may add a shared module under `web/lib/`, or a value the renderer hands to both, so that they read one field of patches. It takes its chance from the renderer's stream, as every effect does.

Draw `play:hillside`, the moss path and `play:room` at 1 and 0.75, versions 0, 1, 2 and 11, today and tried, each at least 640 wide. Say whether you can pick out a hexagon or a star on the hill from two metres away, and what the room loses. Then stop: the main session looks and answers in the same session.

## Step 3, after the trial: what is built

Added on 2026-12-26 from the report of steps 1 and 2 (`docs/reports/DR-23.md` on the branch) and its sheets, which the main session looked at. Step 1's figures stand. The trial is taken: with `lead` the hill holds stars that can be picked out, and the room's chair, curtain and wall read as inlaid. Three things are built, in this order, and go into one push.

**1. LSD's ridges do not jump.** Nothing of step 1 goes live before this. The report's likely cure first: the grain that straight ridges follow is read off an evenly averaged copy, as `surface-geometry` reads its own (`EVEN`). If that is not enough, straight ridges keep 360 rows at every size as well (today 288 from 0.024 up). Any other cure is yours to choose.

| Check | How it is held |
|---|---|
| "With corners nothing changes at once" at LSD's own figures | the test in `surface-relief.test.mjs` takes its values from the draft at 0.5, 0.75 and 1, and not from a list, so that it cannot go stale again. Its three limits stay (0.3, 0.2 and 0.8 percent). At 640 by 360 and at 1280 by 720 |
| The moving hillside at 0.5, by the report's own measure (blocks of 20 pixels that change by over 12 levels from a frame to the next) | write down the mean and the worst. Aim at 0.5 percent and 2 (today's draft 0.2 and 0.9, step 1 as pushed 4.5 and 11.7). If that is out of reach, say what the least was and what is left of it to the eye, from the frames themselves |
| Round ridges | psilocybin, DMT and every other draft with `corners` 0: the same bytes as before, over 8 frames each |
| The cost | `node tools/count_reads.mjs` for LSD before and after; `cost.test.mjs` passes as it is |

**2. No zigzags in the sky.** Straight ridges keep clear of a sky as the round ones do with `skyline` (FX-106), which changes nothing at `corners` 1 today. Set it in LSD's draft. Held by the skyline test's own measure in the versions it draws. A pale wall indoors keeps its ridges. If the ridges' straight lines make this a larger job than an hour's, leave it, and say what you found.

**3. `lead` in LSD's draft.** `lead` in both effects 0 up to 0.5 and 1 from 0.7; the tiles' `tone` 0.45 up to 0.5 and 0.9 from 0.7, their `edge` 1.4 up to 0.5 and 1.7 from 0.7, as tried. The tiles keep their size. Look at 0.6 as well, where both are half there, and at the way up from 0.5 to 1 in motion, 3 seconds at 24 a second: patches must not be seen to switch. If they do, spread the change wider and say how. `sweep.mjs` shows no loss from 0.5 to 1. `docs/EFFECTS.md` has the two parameters, and `web/effects.json` or `web/prototypes.json` whatever a new parameter asks of them.

Draw again with the finished draft, for the owner: LSD at 0.5, 0.75 and 1 on `play:hillside` and `play:room`, versions 0, 1, 2 and 11, today beside new, each at least 640 wide.

## Step 4: the top is not barer than the middle

Added on 2026-12-26 from the six sheets of step 3, which the main session looked at. At 0.5 LSD is right: nests of straight ridges cover the hill, the chair, the carpet and the pale wall. The rest of step 3 is taken as built. But at 0.75 and 1 less of the scene has a pattern than at 0.5, and what ridges are left are fainter. It shows on the hill in versions 0 and 2 (the middle and the right), on the chair in version 0 and its left side in version 11, and on the red carpet in versions 2 and 11. Somebody who moves the slider up sees the pattern go away. `sweep.mjs` cannot see this, since the drifting and the colour grow meanwhile.

Two causes, to be tried in this order:

1. **The bare border** (`web/lib/lead.js`): the ridges are gone from 0.5 of the field and the tiles are whole only from 0.65, and a figure is judged at seven places. Let the one begin where the other ends, or let them overlap by about the width of a ridge. `lead.test.mjs` may take a new limit for "both", as small as it can be; say what it was and is.
2. **The ridges grow faint towards 1:** from 0.5 their `texture` rises from 0.2 to 0.45 and their `tint` falls from 0.6 to 0.45. Hold both at the figures of 0.5. `amount` may rise a little if they are still fainter than at 0.5.

If a third is needed, the share of the frame that is the tiles' may change, or the tiles' `amount` at 0.75.

| Check | How it is held |
|---|---|
| The pattern never covers less as the slider goes up | the frame drawn with the draft, and with the strengths of `surface-relief` and `surface-geometry` at `[[0, 0]]`: the share of blocks of 20 pixels under the skyline whose mean difference is over a level you choose, so that the bare places seen in the sheets count as bare. At 0.6, 0.75 and 1 it is no less than at 0.5, on the hillside and in the room, in versions 0, 1, 2 and 11. Write down the shares before and after. A test holds it for one scene and two versions |
| Nothing jumps | step 3's slide test and moving hillside, with the new figures |
| Below 0.5 and at 0.5 | the same bytes as step 3 |
| The other drafts | the same bytes |

If full cover makes the top a crowded picture in which neither pattern can be picked out, stop where it is best and say so: what matters is that both can be picked out and that no large part is bare. Draw the four sheets at 0.75 and 1 again.

## Step 5: nothing flickers when the camera moves

Added on 2026-12-26 from a review of `e74de75`, and tried by a second reader. The page's own two scenes are far steadier than on today's page, and the top is covered. A clip held in the hand is not steady, and that is what a visitor brings. `docs/work-orders/DR-23/move.mjs` draws and counts it (its head says how; it needs this branch's `web/tests/slidetools.mjs`): the two effects alone, 640 by 360, the Park Service's room from second 28, two seconds at 24 frames.

| Blocks that change by over 10 levels in a frame, mean and worst, in percent | Today | `e74de75` | Tried: parts 1 and 2 below |
|---|---|---|---|
| 0.5, version 0 | 0.37; 3.5 | 0.61; 5.1 | 0.45; 4.4 |
| 0.5, version 1 | 0.39; 3.5 | 0.64; 4.5 | 0.46; 4.5 |
| 0.5, version 2 | 0.37; 3.5 | 0.92; 7.0 | 0.42; 4.1 |
| 0.6, version 0 | 0.50; 4.1 | 1.18; 7.5 | 0.48; 4.5 |
| 0.75, version 0 | 0.71; 4.5 | 0.91; 6.8 | 0.58 in the mean |
| 1, version 0 | 1.24; 12.1 | 0.71; 5.3 | 0.64; 4.7 |

**Merge the session branch first.** It has the tool, and the mend of the test that failed on your last run ("Save picture", in `still-clip.test.mjs`: the test's own fault, not yours). `one-course.test.mjs` and `paused-people.test.mjs` conflict: the deliriants' figures are the session branch's, and LSD's and psilocybin's are yours. What "the same bytes" means below is this merge before your first change.

**1. `lead` does not fall back with a move.** `settle` reads every effect at 0.7 to 1 times the level, and `lead` climbs from 0.5 to 0.7. So at 0.75 a moving camera held it at 0.19 to 0.61 for ten seconds, and ridges lay over tiles again, both half there. `settledValues` (`web/lib/profile.js`) reads `lead` at `now`, as it reads the blinks, and all else as before. The parameter says so itself, by a key beside `steady` that you name, and not by its name in the loader. Do not give the key a default in `prototypeEntries` (`prototype.test.mjs` compares the entries whole). `settledValues` returns early where a profile has no `blinks`: that condition changes too. The page, the save and `window.sensorium.clip` all go by it, so none needs a change of its own. `lead` still climbs with the come-up. Say it in `docs/PROFILES.md` where `settle` is described and in the head of `web/lib/settle.js`. A test in node holds it: with `open` under `now`, `lead` is read at the one and `amount` at the other, with `blinks` in the profile and without.

**2. No nest goes by the grain.** A nest that did changed its mind in front of the viewer: on the clip at 1 a chevron became a hexagon from one frame to the next, and in the room at 0.5 a nest on the curtain came and went nearly every other frame in version 5. The slide test did not see it, since it draws one seed. In `FIGURES` (`surface-relief.js`) every figure goes by its hash, `back` is 0, and the long lozenges and what only they need go. The ridges still turn along a grain by `across` in `figureAt`. The main session looked at the two side by side at 0.5: nothing is missed.

The test "with corners the ridges lie along a strong grain" then gives 0.480 at 30 degrees for a bar of 0.6. Raise the weight of `across` from 0.7 to 1.4 of `FIGURE`. A second reader tried three weights, each with parts 1 and 2:

| Weight | Stripes at 30, at 120, at 30 turned, at 120 turned | The clip at 0.5, versions 0, 1 and 2 |
|---|---|---|
| 0 | 0.244, 0.362, 0.239, 0.356 | not run |
| 0.7 | 0.480, 0.543, 0.422, 0.525 | 0.45, 0.46, 0.42 |
| 1.0 | 0.555, 0.595, 0.500, 0.577 | 0.46, not run, 0.41 |
| 1.4 | 0.641, 0.661, 0.566, 0.643 | 0.47, 0.45, 0.42 |

The bars become 0.58, 0.60, 0.50 and 0.58. Say in the test and in the report that the third and fourth are lower than they were (0.72 and 0.71), and why.

**3. A black picture keeps its ridges.** At 1 the tiles draw nothing on black, and the ridges have given way to them: 59 percent of a black frame is bare, for none today. The reviewer's mend, in `STANDING`: `mix(1.0, ridgesKeep(...), smoothstep(0.02, 0.1, near.a))`. None is bare with it, and a dark room keeps its pixels. A test holds it: a black frame at 1, by the measure of step 4.

**4. The tests see it.** The slide test reads the draft's own `lead` and no longer sets it to 0. [At 1 with `lead` 0 it judged eyes that `gaze` closes and opens, 0.83 percent in version 1, which the draft does not show.] It draws the seeds of versions 0 to 5 at 0.5 on 360 rows with 16 frames, and at 1 on 720 rows with 6, and seed 7 as now. Split the file if it passes 400 seconds. And each of these breaks went unnoticed. Each is to fail a test, one test for several where that can be:

| Break | Where |
|---|---|
| a patch turns at `lead` 0.15 with no fade | `surface-geometry.js` |
| `lead` rounded to 0 or 1 | `surface-geometry.js` |
| the front as wide as it was before step 4 | `surface-geometry.js` |
| no `shared` handed over, so that every version has one field | `web/lib/render.js` |
| a `shared` of its own for each effect, so that the two fields do not match | `web/lib/render.js` |

`cost.test.mjs` still lets LSD read 545 texels a pixel, and it read 375: set the bar about a tenth over what is built.

| Check | How it is held |
|---|---|
| The clip at 0.5, 0.6, 0.75 and 1, versions 0, 1 and 2 | `move.mjs`: the table above with a column for what is built. At 0.75 and 1 `lead` is 1 throughout. Look at the frames in order, not at the figures alone |
| The top is not barer than the middle in motion either | on the clip's frames, by the measure of step 4, versions 0, 1 and 2: 0.75 covers at most 8 points less than 0.5, and 1 no less. [Tried: 85.6, 86.0 and 86.3 percent at 0.5; 85.0, 79.1 and 83.1 at 0.75, with a worst frame of 62.8 in version 2; 94.8 at 1 in version 0. The bare strips named below are the rest.] |
| The page's own scenes | the slide test, the moving hillside, and step 4's shares: no share falls by over two points from step 4's |
| Psilocybin and the other three drafts | the same bytes |
| Intensity 0 | the input |

Draw one sheet: the hillside, the moss path and the room at 0.5 in versions 0 and 5, before this step above and after it below.

**Not in this step:** the straight bare strips between two patches of tiles on a plain surface. They stand there, and are more than "the seam where a patch changes its tiling": let the report say so.

## Step 6: no bare strip between two patches of tiles

Added on 2026-12-26. On a plain wall at 0.75 and 1 a bare strip, up to about a twelfth of the height wide, runs along the border of two patches of tiles, where ridges stood on the page before. The main session took three parts away one at a time on the Park Service's room, versions 0 and 2 at 1:

| Taken away | What the strips did |
|---|---|
| the front between an old tiling and a new one | stayed |
| the shared field, in the tiles alone (`tilesKeep` as 1) | stayed |
| `roomOf`'s border, so that a figure stands up to the border and is cut there | went |

So it is the rule that no figure is cut (`roomOf`, `bare` and the small stars in `web/effects/surface-geometry.js`). It was made when ridges stood under the seam, and with `lead` none do. The picture beside this order (`DR-23/step6-as-built-left-tried-right.jpg`) shows both. The tried change is one line, in `roomOf`: `return uLead > ${TURNS} ? 1.0 : border - 0.004 - 0.003 * turnOf(1.9 * t.middle + 1.7);`. (The figures here are from the same line with `> 0.0`, which at these levels is the same code path.) By `move.mjs` it flickers as what is built does: 0.58, 0.61 and 0.56 at 0.75, 0.67, 0.78 and 0.71 at 1 (built: 0.58, 0.61, 0.56, 0.66, 0.77, 0.70).

**What to build.** With `lead`, the tiles of two patches meet with no bare strip. Two ways, in this order:

1. **Cut at the border,** as tried. Slivers of a figure stand against the next patch's. Look at the border enlarged, on a pale wall and on a dark one, at 360 and 720 rows. [A second reader saw a few flat, pale half-shapes on the pale wall at 360 rows, and at full size read them as tiling. The dark wall and 720 rows were not looked at.]
2. **Only if the slivers catch the eye at full size:** a figure stands whole where its middle is in its own patch, and the next patch's give way to it there. This reads two patches near a border, so watch the cost.

The switch stands at `TURNS`, `lead` 0.15: every tile is gone there, since a patch turns there, so nothing steps. A switch at 0 does step (a block of 20 pixels changes by 32 to 36 levels, for 3.9 with the switch at `TURNS`), and a slope in its place makes the small stars pop (13 to 18). Where `lead` is 0 every byte stays, and so do the other drafts.

| Check | How it is held |
|---|---|
| No bare strip, a test | on a plain grey picture at `lead` 1, versions 0 to 5: the share of pixels changed by over 3 levels within 0.05 of the height of a border, over the same share beyond 0.1 of it, is at least 0.9. Only pixels where `leadAt` is at least 0.55 count. The borders come from `grainHash` with the effect's seed, as in "no line stands on the border of two patches". [Tried: 0.42 to 0.49 as built, 0.97 to 1.04 with the change. Counted by blocks of 20 pixels it passes as built in two versions.] |
| No bare strip, the clip | the share of blocks of 20 pixels changed by over 3 levels, against the input as the browser decodes it (another decoder differs by about 8 levels, and then every block counts as covered). [Tried, versions 0, 1 and 2: at 0.75 from 90.5, 81.7 and 86.8 percent to 95.1, 83.6 and 89.7; at 1 from 97.8, 90.7 and 95.6 to 99.0, 91.6 and 96.7.] It rises in each |
| Nothing flickers more | `move.mjs` at 0.6, 0.75 and 1, versions 0, 1 and 2: no mean over 0.05 above what is built. The two slide tests draw the ridges alone and say nothing of this |
| By degrees | the test in `lead.test.mjs` takes steps of 0.01 too, and no block of 20 pixels changes by 8 levels or more in one. [As it stands it passes with a switch at 0.] Break it with that switch |
| The page's own scenes | the hillside and the room at 0.75 and 1, versions 0, 1, 2 and 11, looked at before and after: both patterns can still be picked out. ["Both patterns" in `lead.test.mjs` rises to 2.5 to 3.6 percent, for a bar of 4.] |
| Cost | texture reads by `cost.test.mjs`: within its bar. [Tried: 377 a pixel for 376.3.] |
| 0.5 and below, psilocybin and the other three drafts, intensity 0 | the same bytes |

Merge the session branch first. It splits the slide test in two (`relief-slide.test.mjs`, `relief-slide-large.test.mjs`, with `reliefslides.mjs`), since on GitHub's machine it took 15 minutes. Leave both as they are.

Sentences that become false with it: the head of `web/lib/lead.js` ("drawn whole or not at all"), the head of `surface-geometry.js` ("Whole figures"), items 9 and 15 in the head of its test, the effect's part of `docs/EFFECTS.md` if it says so, and the draft's `source`. "No line stands on the border" and "every figure is whole" run at `lead` 0 and stay.

**Not in this step:** pale surfaces on which the ridges are faint, as the lit wall by the lamp, and the bare spot beside it in version 2, which no border makes. Add a "Step 6" of at most fifteen lines to the report, with one sheet.

## Report

`docs/reports/DR-23.md`, at most a page and a half, with at most eight sheets under 400,000 bytes each in `docs/reports/DR-23/`: each check with its figure, the wall's and the sky's colour, the flash counts, what you saw in motion, what is worse than today, and the trial at its best and at its worst.
