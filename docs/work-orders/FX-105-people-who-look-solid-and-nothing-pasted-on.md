# FX-105: deliriants, people who look solid and nothing pasted on

> **Status 2026-12-26:** built in two rounds, reviewed twice and merged, with the second review's one fault mended (two people in one place after the slider is moved). Left: pages of writing still read as grey sheets, which is FX-109; how much light falls on the dark people waits for the owner.

**Branch:** `fx-105`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** six hours. Commit after each step.

## Decides

The owner's word of 2026-12-24 is that these hallucinations "look and feel like reality": a waking dream, vivid, ordinary and disorienting. DR-19 looked at the draft afresh (`docs/reports/DR-19/deliriants.md`) and found five things that break it with the eyes open. Read that report first and open its pictures. It names the version, the second, the level and the scene of every frame.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | At 0.7, where the page opens this draft, nine people in ten are see-through | A person is there or not. Whoever is there is solid at every level |
| 2 | Pages, a plate and a line-drawn face lie flat across open ground, a road, a curtain | Writing stands on a wall or is not there. The drawn face is gone |
| 3 | The same flat grey head and shoulders stands in the sky, or over somebody nearer | It is gone from the draft |
| 4 | A walking man's hand and trouser leg tear into strips for a frame or two | Each frame of a walk is a whole person |
| 5 | The whole place is out of focus while the people on it are sharp | What one looks at is clear. The edges of the view may be soft |

Everything named here is guessed, and nobody has rated it. The people themselves, their clothes, their light, where they stand, how they walk and the dream behind closed eyes stay as they are.

### Why so

- **1.** No account in `docs/research/things-that-are-not-there.md` calls a thing, a pet or an object see-through. Most replications of ordinary people are half see-through (`docs/research/people-who-are-not-there.md`), so the evidence is split, and the owner's word decides. The half came from FX-93's order, which called it a guess.
- **2.** FX-71 and DR-11 kept something on ground with no wall because the scene was empty otherwise. Now people, chairs and changed things come there. FX-91 took the drawn face out of the closed list for the same reason as here: it is a drawing.
- **3.** FX-95 took this effect's spider out of the draft because it read as a drawing beside the real-looking ones. The head and shoulders reads so beside the people of FX-93.
- **5.** Poor sight is in `docs/SUBSTANCES.md` and in the references, so it does not go. "Vivid" is the owner's later word.

## Files

May touch:

- `web/effects/apparitions.js`: `bodyOf`, what calls it, and what step 1 needs of how somebody goes
- `web/effects/projections.js`: whether a place is a wall
- `web/lib/people.js`: the step between two pictures of a walk, and the rows of the walks in `SHEETS`
- `tools/people_sheets.mjs`, the six `web/scenes/people/*-walk.webp` and `web/tests/parts/*-walk.png`, for step 4
- `tests/large_files.json`, a line a sheet if one comes over 400,000 bytes
- `web/profiles/deliriants-draft.json`: only the values the steps name, their `source` lines, and `about`
- `web/tests/people.test.mjs`, `ordinary-people.test.mjs`, `apparitions.test.mjs`, `projections.test.mjs`, `draft-deliriants.test.mjs`, `moved-and-misread.test.mjs`, `things.test.mjs`, only where a step changes what they hold; a new test file if one of them would pass its share of the time (`docs/page/tests.md`)
- `tools/ci_seconds.json`, a line for a new test file; `docs/EFFECTS.md`, `docs/PROFILES.md`, `README.md`, `docs/page/prototypes.md`, only the sentences this makes untrue
- `docs/reports/FX-105.md` and its folder

May not touch: the module `peripheral-information-misinterpretation.js` (it stays for other profiles), `web/lib/render.js`, `web/app.js`, `blinks.js`, `internal-hallucination.js`, the pictures of those who stand and sit, the closed list, the sound, the other drafts, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If one of them must change, stop and say which.

The place of every entry in the draft's list stays, because an effect's seed comes from it (`web/lib/seed.js`). So nothing is taken out of the list. A value is set to 0.

## Do

Draw the "before" frames first, all of them, with `docs/work-orders/DR-19/look.mjs` (its header has the options; whole courses, no `--fresh`). It draws the draft as the page plays it. A lone still from `window.sensorium.render` or `tools/compare.mjs` does not: it has no blinks, no trails, and people frozen at one second.

1. **People are whole.** `docs/reports/DR-19/deliriants/trial-1.diff` is the start: `bodyOf` loses its half. After this order the slider says how many come, and never how solid they are. Somebody is there where their weight (`weightOf`) is over 0, and is then whole.
   - *At a level held still* nobody is between nothing and whole for longer than a coming or a going takes (`QUICK`, 0.3 seconds, or behind the lids). In the trial one in ten still is, because `bodyOf` rises over the first tenth of the weight.
   - *As the level moves*, up or down, each comes or goes in `QUICK` at the moment their own weight leaves or reaches 0, or at once if the lids are fully shut then. So as an experience ends they go one at a time, with the eyes open or shut. That is accepted. [Lids that are shut at the right moment are rare: in the default course `people` falls to 0 between the 20th and the 25th second, and in 76 versions of 200 a shut falls there.]
   - This is a memory of the frames drawn, as `leaves` is (`peopleNow`), and may be kept in `stands`. A frame drawn first, a frame drawn after a jump back or forward in time, and a paused frame drawn again take the end state at once. So at a level held still a frame reached directly is the frame reached in order, as `ordinary-people.test.mjs` holds. `peopleNow` returns at once where `people` is 0, and skips a weight of 0: both must let somebody finish going.
   - At intensity 0 the renderer leaves the effect out, so nothing is drawn, at once.
   - Write what the slider says now in the draft's `source` line and in the module's comment.
2. **Writing only on a wall.** `trial-2.diff` is the start: a page is left out where its place is rougher than 0.3. Set `drawing` to 0 at every level of the draft. Then draw the frames of the report's finding 2 and look for what is left. The second page of the room, over the curtain and the mirror, must be gone. The pages of the plain walls must be there still. `placeItem` may return the roughness, or keep it, for the test and the report.
3. **The grey head and shoulders.** Set `peripheral-information-misinterpretation.amount` to 0 in the draft, at every level.
4. **The walk.** A stride has 12 pictures, 11 a second, and the page draws the moments between by leading each point from one picture to the next. Where an arm passes the body the two disagree, and the frame is made of scraps of both. Two things together:
   - *Twice the pictures.* Make the six walk sheets anew with 24 pictures a stride, in 8 columns and 3 rows, so that neither side of a sheet passes 4,096 pixels: `tools/people_sheets.mjs`, whose header says what it needs. The library can be cloned from a cloud session. Same person, clothes, light, size and quality, `--only walk`, and `--parts` for the masks of the tests. Look at every sheet against the old one: each even picture should be the old picture. State the bytes of the six before and after.
   - *One picture where they disagree.* `docs/work-orders/FX-105/round.diff` is a trial by the main session on 12 pictures. Within a twentieth of the cell of a place where the two disagree it takes the nearer picture as it is. Over a stride of 64 frames the most loose pieces of a body went from 9 to 26 down to 4 to 12, by walker, and frames with over 20 loose pixels from 68 to 15 in all. But the arm then moves by jumps, and twice the pictures halve those.
   - Draw three with the new sheets: today's step; the trial; the nearer picture for the whole person, 19 to 22 a second, near the rate of film. Take the one with the least torn that still walks smoothly, by a clip at the page's speed of all six, two strides each. If the last looks best, take it: it is the simplest, and then the lines it makes useless go for the walks.
   - The shader has no names for arms and legs, so none of this can go by them. The comments at lines 480 to 535 of `web/lib/people.js` say what each line is for, and `people.test.mjs` holds it. The step for those who stand and sit (`uSlow`) stays as it is.
   - `ordinary-people.test.mjs` line 1785 says 12 and takes 24.
5. **Sight.** `visual-acuity-suppression` blurs the place, and `place` −0.4 gives the edges more of it. Draw the hillside and `web/scenes/room.jpg` at 0.7 and 1, version 1, 22 seconds, with these four:

   | | `blur` | `place` |
   |---|---|---|
   | as today | `[[0,0],[0.2,0.006],[0.5,0.011],[1,0.015]]` | −0.4 |
   | a | the same | −1 |
   | b | `[[0,0],[0.2,0.006],[0.5,0.01],[1,0.01]]` | −1 |
   | c | `[[0,0],[0.2,0.006],[1,0.006]]` | −0.4 |

   Take the one in which the bent chair or curtain reads at a glance in the middle half of the frame and the edges are still soft. `c` is hardly a blur at all at 540 lines. Keep all four on one sheet in the report's folder: the owner chooses if they differ from you.

After the five, draw the draft again as in the report's first two rows (versions 0 to 7 at 1, and four levels), look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **No half person.** A test takes 200 versions at 0.6, 0.7, 0.85 and 1, held, and finds nobody between 0.02 and 0.98 of solid outside the 0.3 seconds of a coming or a going, and outside a walk's own first and last 0.4 seconds, which are outside the frame. Break: put the half back.
2. **As the level moves.** A test walks a course from 0 to 1 and back in 10 seconds each way, at 30 frames a second, over 40 versions. Each who comes or goes by the level is on the way for at most 0.3 seconds and two frames, only ever one way, and begins when their weight leaves or reaches 0. A second pass jumps back in time and gets the end state at once. At 0 the frame is the input. Break: take the memory out, so that they go in one frame.
3. **How many there are** (to report, no bar). The mean number of people on show at 0.7 and at 1 over those versions, before and after. It should be the same but for those just over the line. Report it.
4. **Writing.** On `web/scenes/room.jpg`, the dim room (`room()` of `tools/scenes.py`, at 0.12 of its light), the hillside, the moss path (`web/photo.png`) and the street (`web/scenes/dream/street.jpg`), versions 0 to 7 at 1: which pages are drawn, and how rough each place is. None on the last three. At least one in the room and in the dim room in every version. Break: raise the limit to 1.
5. **The walk.** For each of the six walkers, over one stride in 64 frames, drawn alone on a flat ground 459 pixels tall: the loose pieces of the body and their pixels. Today up to 9 to 26 pieces and 123 to 713 pixels. After: no frame has over 20 loose pixels. A test holds it. A second test holds that no picture is on show for longer than 0.055 seconds at the page's speed (a stride takes 1.07 to 1.23 seconds). Break for the first: take out the step you added. Break for the second: draw every other picture only.
   A count of the pixels that are in neither picture says nothing here, since a leg half way is in neither.
6. **Sight** (to report, no bar). The mean step from a pixel to its neighbours in the middle half of the frame, on both scenes, before and after, beside the input's.
7. **Closed eyes are as they were.** `internal-hallucination.test.mjs` passes, and a frame behind the lids of four versions is equal to the byte before and after, but for a walker who is on it.
8. **At intensity 0 the draft gives the input,** all of versions 0 to 7.
9. **The time a frame takes,** in software, as the report's last table has it: not over 1.1 times today's. A machine six times slower must still pass each new test.
10. **The flash count** of the clip (`--scenes play:hillside`, versions 0 and 1). There is no limit to meet: count it and write it down.
11. **The tests that read the draft or these modules pass** (`grep -l 'deliriants-draft\|apparitions\|projections\|lib/people' web/tests/*.mjs tests/*.py`), and the quick ones of `CLAUDE.md`. These hold what this order takes away, and change so (lines as of b625afb):
   - `projections.test.mjs` 448, 585, 600 and 626: they hold that nothing is drawn on the forest, the moss path and frame 96 now. 253, 262 and 293 follow a page on the forest: give them a moving picture with a smooth wall. The marks alone stay in the module, since the room's pages use them.
   - `draft-deliriants.test.mjs` 81 to 99: `projections.drawing` leaves `STRENGTHS`, and the title and the header no longer name it. Add that `drawing` and the misreading's `amount` are 0 at every level.
   - `moved-and-misread.test.mjs` takes the misreading's `amount` from the draft at 182, 269, 357, 571, 601 and 616: set `[[0, 0.8]]` in the test, and mend its header. 357 would pass and hold nothing otherwise.
   - `ordinary-people.test.mjs` 1785, as step 4 says. Any other test you change, name with its reason.
12. **CI on your branch passed,** read by you on your head commit.

## Not in this order

What else one might take a dark thing at the edge for. New movements or new people. A woman in a green jumper stands first in versions 0, 1 and 6. More that changes with the level when nobody is there.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-105.md`. Sheets before and after for each of the five, at the frames of DR-19's report, and one of all eight versions after. Say what each shows, what got worse, and what is left. Do not say whether it is like the real thing.

## Round 2, after the review of 6dcf6a9 (2026-12-26)

The review took each figure again on the page. The half people, the torn hands, the drawn face and the head and shoulders are gone. Four things are to be mended. The light on the people is not among them.

1. **The walk glides.** On the page a walker takes the pace of the way they go, down to a stride in 1.7 seconds (`SLOWEST`), so the nearest picture is on show for 0.071 seconds in three walks of four: 14 pictures a second and not 19 to 22. The body moves evenly while the legs are held, so the planted leg goes forward with the body and jumps back 9 to 11 pixels, 14 times a second. That is worse than the step it replaced.
   - Take the step between two pictures that was there before, on the 24 pictures: the first row of `step-4-three-ways.jpg`. It had 2 frames of 384 with over 20 loose pixels, 37 at the most, and it glides (`step-4-over-time.jpg`).
   - Look at the hand, the shoe and the back of the knee where they pass. Where a small change makes them whole and leaves the glide, make it. Do not take the trial of `round.diff`.
   - The two bars of "Done when 5" change. No frame has over 40 loose pixels. At the pace the page gives (`loop` as the effect hands it on, in the room, version 1, level 1, from 21.6 seconds, 60 frames a second, 960 wide) the planted leg never goes back by more than 4 pixels from a frame to the next while it stands. The bar on how long a picture is on show goes. Break for the second: the nearest picture.
   - Correct what the header of `web/lib/people.js`, `docs/EFFECTS.md` and the report say of 19 to 22 a second.
2. **Nobody goes in one frame before open eyes, whatever the level does.** Whether somebody walks across, and how long they stay, is asked again at each frame with values that move with the level (`cross`, and the lids' `shut`, which `stayOf` follows). So a man in mid-stride is gone from one frame to the next: version 128, room, 1, second 20.9. Keep a person's walk and stay in `stands` once they are on. Then take out the line of `whole-people.test.mjs` that skips such a case. Its versions take each version's own spread too (`versioned` of `web/lib/profile.js`), as a visitor's do.
3. **Tests for the memory of `Levels`.** Each of these was broken alone and nothing failed: at once behind shut lids; `some` looking only at `people` as it is now; `some` without those already on the way; what `see` keeps; the smooth fade. The second matters most: somebody of low weight who is on show as `people` reaches 0 takes more than one frame to go.
4. **What is said of the writing.** A page needs smooth ground, and a clear sky, a road and a red armchair can be that. The report and the comment at `MOST_ROUGH` say "a page stands on a wall or is not there": say what is so. The rule that knows a sky and a chair is FX-109's.

Then merge the session branch. `README.md`: its Ketamine row and this branch's Deliriants row. `tools/ci_seconds.json`: its figures and this branch's line for `whole-people`. Draw `step-4-over-time.jpg`, `step-4-walker.jpg` and the figures of the walk again. One push, and read CI on that commit.
