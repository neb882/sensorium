# FX-111: DMT's top never goes blank, and it comes down in colour

> **Status 2026-12-26:** built to 7ba023d, whose whole suite passed in CI; reviewed there: no wrong pixels and no blocker, five small faults, four of them in the tests. "Round 2" at the end mends them.

**Branch:** `dr-20-dmt`, on which the look was done. **For:** the builder session that did the look, on Opus 5.6, since its trials and its tools are there. Merge `ccr-3336c323-o8d9o0` into the branch first: this order is on it. **Budget:** three hours. Commit after each step.

## Decides

The first three findings of `docs/reports/DR-20/dmt.md`. Read that report again. The main session looked at its pictures and agrees.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | In 19 of 32 versions the top goes to one flat cream or black sheet for a third of a second as one place gives way to the next | The drawing stays in sight. In a flare it turns yellow and white, in a fall to black only its brightest lines are left |
| 2 | The way down is a tinted, faintly ridged scene, alike in every version | The scene comes back with beads and figures of every colour over it, which thin out |
| 3 | The page says that the place at the top has "the scene's own picture on its walls". Next to nothing of it can be seen there | The page says what is there |

The owner's words that this is for: "Do whatever you want to improve the project" and, of DMT, that they want much more colour. The reference for 1 goes "yellow and white for about a second, with the pods' dots still showing", and for 2 the scene comes back "with small shards of pink and teal scattered over its leaves and stones" (`docs/REFERENCES.md`, the longer Symmetric Vision replication). Every value here is guessed and nobody has rated it.

Finding 4 (little changes between 0.65 and 0.8) is not in this order.

This order overturns two older reasons. FX-49 made a cover one flat colour. WB-40 set the way down at 0.25, because the draft's `eyes`, which grew while hidden at the top, showed along the horizon at a higher level. At 0.5 `eyes` is 0.45 again: the sheet of check 5 says whether they show.

## Files

May touch:

- `web/effects/geometry.js`: `coveredAt`, `covered`, the dissolve's pass and its call, `placeAt`'s comment, the notes at the top that this makes untrue
- `web/profiles/dmt-draft.json`: `comedown.from`, the curve of `closed` in the open list's `blinks`, `about`, and `source` notes that this makes untrue
- `web/lib/sound/render.js`: the one condition in `placeFactor`, and its comment
- `web/tests/geometry.test.mjs`, `geometry-worlds.test.mjs`, `draft-dmt.test.mjs`, `geometry-being.test.mjs`: the four tests that hold today's flat field (`geometry` 15, `geometry-worlds` 5, `draft-dmt` 26, `geometry-being` 16), and new ones
- `web/tests/geometry-rooms-colours.test.mjs`, test 4: it compares a flare and a fall to black, a quarter in, with the module as it was. Take those two moments out of what it compares, and no others
- `web/tests/sound-places.test.mjs`: its `expectedFactor` copies the condition that step 2 changes, so it takes the same condition, there and in the filter of the dissolve's test; and a new test
- other tests that read the draft only where they name the way down's value: say which in the report, and why each still proves what it did
- `docs/EFFECTS.md`, `docs/PROFILES.md`, `docs/page/prototypes.md`, `README.md`: only what this makes untrue
- `docs/reports/FX-111.md` and its folder

May not touch: `visitOf`, `fractal-space.js`, `being.js`, the lists of the draft and their values (`closed` of `blinks` aside), the other drafts, `web/app.js`, `web/lib/profile.js`, the Python, `tools/ci_seconds.json`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If one of them must change, stop and say which.

## Do

1. **The change of place.** Start from `trial.diff` in this order's folder. It is your trial 1 with one change: the two places are mixed over 0.35 to 0.65 of the change and not over 0.25 to 0.75, so that they lie over one another for one or two frames at 12 a second and not for three or four. The main session drew it for versions 2, 8 and 10 and prefers it.
   - The length of a change, its moments, its kind and its `cover` stay as they are.
   - The comments that call the cover a flat colour are put right, `COVERS` among them.
   - `visitOf` still counts a stay from the middle of the change, while the new place now shows from 0.35 of it. It stays so: say it where `placeAt` is described.
2. **The sound stays.** `placeFactor` takes a dissolve's path wherever `at.other` is there, and a cover now has one. It has to go by the kind of the change: a flare and a fall to black keep the rush and the drop they have. The owner has listened to this top and prefers it, so up to the way down the sound stays as it is.
3. **The way down, with open eyes.** `comedown.from` is 0.5, as in your trial 2. In the open list's `blinks`, `closed` becomes `[[0, 0], [0.5, 0], [0.6, 1]]`, where it was 1 from 0.35 up. Without it the lids stay shut over the way down for up to 4.4 seconds (versions 4, 19 and 28 the longest, over 3 in eight of 32), and a visitor sees closed eyes where the colour should be: your looks had the blinks off and could not show it. The cost is that the slider between 0.35 and 0.5 no longer keeps the eyes shut for a spell. The main session accepts it.
4. **The words.** In `about`, "a space of nested forms with the scene's own picture on its walls" becomes "a space of nested forms, where a little of your own picture's light is all that is left of it", and "The come-down goes by way of black." becomes "The come-down goes by way of black, and the scene comes back with beads of colour over it." Look for the same claim elsewhere (`painted` in the documents and in the effect's own notes) and put it right there too.

## Done when

Drawn with `docs/work-orders/DR-19/look.mjs`, whole courses at level 1 on the hillside, blinks off, unless said.

1. **No blank.** For each of the 29 changes under a cover that `docs/reports/DR-20/dmt/changes.mjs` lists, the frame at its middle, at 256 by 144: the lightness (0.2126, 0.7152 and 0.0722 of the three channels, as written, 0 to 255) has a standard deviation of at least 8 in a flare and at least 15 in a fall to black. Today it is 0. In the main session's trial the least was 15 in version 8's flare, and 33 and 37 in the falls of versions 2 and 10. If a version misses its bar, show it and say so: do not turn the bar.
   A fall to black still falls: the mean lightness at its middle is under half of what it is 0.6 seconds before the change begins. If a dark place misses this, say which.
2. **A test for it** in `geometry-worlds.test.mjs` or `draft-dmt.test.mjs`, in place of what holds the flat field today: at the middle of a flare and of a fall to black the frame is not flat, the flare is yellow and white (in the mean red over green over blue, and lighter than either place alone), the fall is darker than either place alone, and just before 0.35 and just after 0.65 of the change only one place is drawn. Take a change from one stay into another and not the one at second 10, where the two places can be the same picture. Nothing jumps at the middle: the mean difference between the frames at 0.499 and 0.501 of the change is at most 1.5 times that between 0.496 and 0.499, plus one level. (Measured on the whole draft at 256 by 144: 0.8 times with the mix, 2.6 to 6.5 times without it. The draft's own grain makes two neighbouring frames differ by up to 16 levels, so a bar in levels alone proves nothing there.) Break: put today's `covered` back; leave out the mix. The tests of `placeAt` hold `other`, `mix` and `numbers` for a cover as they do for a dissolve.
3. **Outside the changes nothing moves.** Versions 0, 2 and 8 at 1, one frame inside a stay each and one in a dissolve: equal to today's to the byte, shown once in the report. `beings`: `visitOf` gives what it gave.
4. **The sound.** The DMT draft's sound for a 30 second course at 1 and at 0.95, versions 0 to 3, from silence and from a plain noise: up to second 19.5 every sample is today's. From there to 20 the guard already hears what follows and may move them, by at most 0.1 dB (0.052 at the most in 24 renders). A test in `sound-places.test.mjs`: over a flare and a fall to black the factor of a parameter is what the cover alone gives. Break: the condition as it is today.
   The way down's level changes, since the sound follows the same course: up from silence, by about 12 dB at the most, and down over a loud input. Write down the root mean square of each second from 20 to 30 of what `renderSound` gives, before and after, from silence and from the noise. It passes the guard. Nobody has listened to it: say so.
5. **The way down.** A sheet before and after at seconds 20.8, 21.4, 22, 23, 24, 25 and 27, versions 0, 3 and 5, on the hillside, the room, `web/scenes/dream/street.jpg` and a dim room. The strength of colour (the largest channel less the smallest, in the mean) at 22 and 23 on the hillside is higher than today in all three versions. No mean difference between neighbouring frames at 12 a second, from 21 to 30, at 256 by 144, is above 16 of 255 (today's largest is 15.6, the trial's 12.3).
   Then the same with the blinks as the draft has them, versions 0 to 31, no picture needed: after second 20 the lids are shut for no longer than today, 0.6 seconds at the most. A test for that, in `draft-dmt.test.mjs`. Break: the old curve. Say whether eyes show along the horizon in any picture of the sheet.
   Below 0.5 the profile now comes down without the black, since the black is only for a course set above `from`. Look at 0.4 on the hillside and say what it looks like.
6. **At intensity 0** versions 0 to 11 give the input itself, in a change as well.
7. **The time of a frame and the flashes.** The time inside a change, before and after, measured in the same hour: a change costs a second drawing for 0.36 seconds. The flash count of `play:hillside`, 12 to 18 s at 12 a second, versions 0, 8 and 11 at 1, and of 20 to 30 s, version 0. There is no limit to meet: count it and write it down.
8. **What a visitor sees.** A sheet of four changes, 12 frames a second, today above and new below: versions 8, 11, 2 and 10. One frame from the middle of each at 1280 by 720.
9. **The tests that read the draft or `geometry` pass,** in CI's browser, and the quick Python tests of `CLAUDE.md`. Each new test passes on a machine six times slower, and draws small frames of `geometry` alone where it can.
10. **CI on your branch passed,** read by you on your head commit, after merging the session branch.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-111.md`. Say what got worse, first. Do not say whether anything is like the real thing.

## Round 2 (2026-12-26, after the review of 7ba023d)

The review drew the changes, the way down, the lids and the sound, and found the pictures right. It broke the code in fourteen places and seven went unseen. **Budget:** three quarters of an hour. Merge `ccr-3336c323-o8d9o0` into the branch first. No picture is owed.

| # | What was found | Do |
|---|---|---|
| 1 | `comedown.from` put back to 0.25: every test passes | In "FX-111: on the way down the eyes are open" (`web/tests/draft-dmt.test.mjs`) hold as well that `colour-cells`' `cover` is over 0 at some moment from second 21.2 to 22. At 0.25 it is 0 there |
| 2 | The mix run backwards (`uT` turned round, or `from` and `to` changed over for a cover): every test passes | In `web/tests/geometry-worlds.test.mjs`, beside the moments 0.349 and 0.651, hold 0.36 as nearer the place before and 0.64 as nearer the place after. The review tried it: the break fails and the code passes |
| 3 | `uVeil` without `drawn`: with every strength at 0 a flare would change the input, and no test sees it | The test "geometry with nothing drawn is the input in the middle of a dissolve" once more in the middle of a flare (the review used `sinceTop` 14.55 and the first seed whose stay 1 comes by a flare). Tried as well |
| 4 | Lids half shut the whole way down pass the test of the lids | It counts `c > 0.5`. Count `c > 0.1` |
| 5 | The words of `places` under Tune say a cover is "a flat field at its middle, where the place switches" (`web/effects/geometry.js`) | Say what is drawn: a flare of yellow-white or a fall to black, over which the drawing stays in sight while the one place gives way to the other. Write `web/prototypes.json`'s copy of the words anew if it holds one |
| 6 | The page says "This profile comes down by way of black." at every level. It does so only above `comedown.from`, which is now 0.5 | `riseNote` in `web/app.js`: " Set above 0.5, this profile comes down by way of black.", the figure read from `comedown.from`. `web/tests/come-down.test.mjs` holds the sentence, and `docs/page/course.md` quotes it: change both. This file is allowed for this line alone |
| 7 | Versions 4, 18 and 25 shut the lids on the way up by the old curve and do not now, so their way up differs from today's between seconds 2.1 and 4.4, and the sound of version 4 by 0.01 dB | Nothing to build. Write it into the report, where it says that every sample up to 19.6 s is today's |

Each new or changed test is broken once, and the report says what failed. Run the files touched, `draft-dmt-sound`, `prototypes` and the quick Python tests of `CLAUDE.md`. Push once, and read the CI run on that commit.

Left as they are, and written in the report: at exactly 0.5 the way down changes its kind, so a slider moved across it between seconds 20 and 21.2 drops the picture into the black at once (it did so at 0.25). `about`'s "a little of your own picture's light" is true in figures and hardly to be seen.
