# FX-105: deliriants, people who look solid and nothing pasted on

> **Status 2026-12-25:** written, not started.

**Branch:** `fx-105`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

## Decides

The owner's word of 2026-12-24 is that these hallucinations "look and feel like reality": a waking dream, vivid, ordinary and disorienting. DR-19 looked at the draft afresh (`docs/reports/DR-19/deliriants.md`) and found five things that break it with the eyes open. Read that report first and open its pictures. It names the version, the second, the level and the scene of every frame.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | At 0.7, where the page opens this draft, nine people in ten are see-through | A person is there or not. Whoever is there is solid at every level |
| 2 | Pages, a plate and a line-drawn face lie flat across open ground, a road, a curtain | Writing stands on a wall or is not there. The drawn face is gone |
| 3 | The same flat grey head and shoulders stands in the sky, or over somebody nearer | It is gone from the draft |
| 4 | A walking man's hand and trouser leg tear into strips for a frame or two | Each frame of a walk is a whole person |
| 5 | The whole place is out of focus while the people on it are sharp | What one looks at is clear. The edges of the view may be soft |

Everything named here is guessed, and nobody has rated it. The people themselves, their clothes, their light, where they stand and the dream behind closed eyes stay as they are.

### Why so

- **1.** No account in `docs/research/things-that-are-not-there.md` calls a thing, a pet or an object see-through. Most replications of ordinary people are half see-through (`docs/research/people-who-are-not-there.md`), so the evidence is split, and the owner's word decides. The half came from FX-93's order, which called it a guess.
- **2.** FX-71 and DR-11 kept something on ground with no wall because the scene was empty otherwise. Now people, chairs and changed things come there. FX-91 took the drawn face out of the closed list for the same reason as here: it is a drawing.
- **3.** FX-95 took this effect's spider out of the draft because it read as a drawing beside the real-looking ones. The head and shoulders reads so beside the people of FX-93.
- **5.** Poor sight is in `docs/SUBSTANCES.md` and in the references, so it does not go. "Vivid" is the owner's later word.

## Files

May touch:

- `web/effects/apparitions.js`: `bodyOf`, what calls it, and what step 1 needs of how somebody goes
- `web/effects/projections.js`: whether a place is a wall
- `web/lib/people.js`: the step between two pictures of a walk
- `web/profiles/deliriants-draft.json`: only the values the steps name, their `source` lines, and `about`
- `web/tests/people.test.mjs`, `ordinary-people.test.mjs`, `apparitions.test.mjs`, `projections.test.mjs`, `draft-deliriants.test.mjs`, `moved-and-misread.test.mjs`, `things.test.mjs`, only where a step changes what they hold; a new test file if one of them would pass its share of the time (`docs/page/tests.md`)
- `tools/ci_seconds.json`, a line for a new test file; `docs/EFFECTS.md`, `docs/PROFILES.md`, `README.md`, `docs/page/prototypes.md`, only the sentences this makes untrue
- `docs/reports/FX-105.md` and its folder

May not touch: the module `peripheral-information-misinterpretation.js` (it stays for other profiles), `web/lib/render.js`, `web/app.js`, `blinks.js`, `internal-hallucination.js`, the pictures of the people, the closed list, the sound, the other drafts, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If one of them must change, stop and say which.

The place of every entry in the draft's list stays, because an effect's seed comes from it (`web/lib/seed.js`). So nothing is taken out of the list. A value is set to 0.

## Do

Draw the "before" frames first, all of them, with `docs/work-orders/DR-19/look.mjs` (its header has the options; whole courses, no `--fresh`). It draws the draft as the page plays it. A lone still from `window.sensorium.render` or `tools/compare.mjs` does not: it has no blinks, no trails, and people frozen at one second.

1. **People are whole.** `docs/reports/DR-19/deliriants/trial-1.diff` is the start: `bodyOf` loses its half. Two things it leaves:
   - *Those just over the line.* At a level held still about one person in ten is still see-through, because `bodyOf` rises over the first tenth of their weight. Nobody may be drawn between 0 and 1 for longer than somebody takes to come or go (`QUICK`, 0.3 seconds), at any level held still.
   - *As the level falls.* In the trial a woman is whole at 22.9 seconds and gone at 23.1, with the eyes open. Wanted: whoever is there when the level falls stays, whole, until the lids next shut fully or they walk out of the frame, and is gone behind the lids. When `people` itself comes to 0 they go in `QUICK`, shut or not, as intensity 0 is the input. At a level held still nothing of this shows. If keeping them costs the rule that a frame reached directly on a still picture is the frame reached in order, keep the rule, let them go in `QUICK`, and say so.
   - What the slider then says is how many come. Write that in the draft's `source` line and in the module's comment.
2. **Writing only on a wall.** `trial-2.diff` is the start: a page is left out where its place is rougher than 0.3. Set `drawing` to 0 at every level of the draft. Then draw the frames of the report's finding 2 and look for what is left. The second page of the room, over the curtain and the mirror, must be gone. The pages of the plain walls must be there still.
3. **The grey head and shoulders.** Set `peripheral-information-misinterpretation.amount` to 0 in the draft, at every level.
4. **The walk.** A point of the body is led from one picture of the stride to the next by its own way. Where an arm passes the body the two pictures disagree, and the frame is made of scraps of both. Where they disagree take one picture for that whole part, arm or leg, and not point by point; `trial` of the report's middle row takes the nearest picture for the whole person, which is whole and moves 11 times a second. Go through every one of the six walkers for two strides, before and after. Do not bring back what the earlier rounds mended: the comments at lines 480 to 535 of `web/lib/people.js` say what each line is for, and `people.test.mjs` holds it. If an honest hour finds nothing better, take the nearest picture where the arm is near the body and the blend elsewhere, and show how that moves.
5. **Sight.** `visual-acuity-suppression` has `blur` 0.015 at 1, and `place` −0.4, which gives the edges more of it. Draw the hillside and the room at 0.7 and 1, version 1, 22 seconds, with these: as today; `place` −1; `place` −1 with `blur` 0.01; `place` −0.4 with `blur` 0.006. Take the one in which the bent chair or curtain reads at a glance in the middle half of the frame and the edges are still soft. No value may weaken from 0.5 to 1. Keep all of them in the report's folder on one sheet: the owner chooses if they differ from you.

After the five, draw the draft again as in the report's first two rows (versions 0 to 7 at 1, and four levels), look at every frame at full size, and say what is worst now. Do not mend it.

## Done when

1. **No half person.** A test takes 200 versions at 0.6, 0.7, 0.85 and 1, held, and finds nobody between 0.02 and 0.98 of solid outside the 0.3 seconds of a coming or a going, and outside a walk's own first and last 0.4 seconds, which are outside the frame. Break: put the half back.
2. **As the level falls.** A test walks a course from 1 to 0 in 10 seconds at 30 frames a second, over 40 versions. Nobody who stands leaves before open eyes except in the last stretch, where `people` is under a value you state. At 0 the frame is the input. Break: take the keeping out. If you had to let them go in `QUICK`, the test holds that instead.
3. **How many there are.** The mean number of people on show at 0.7 and at 1 over those versions, before and after. It should be the same but for those just over the line. Report it.
4. **Writing.** On the room, the dim room, the hillside, the moss path and the street (`web/scenes/dream/street.jpg`), versions 0 to 7 at 1: which pages are drawn, and how rough each place is. None on the last three. At least one in the room and in the dim room in every version. Break: raise the limit to 1.
5. **The walk.** For each of the six walkers over two strides at 60 frames a second: the pixels that are body in the frame and in neither of the two pictures it is made of, and the pieces of the body that hang loose. State both before and after. Hold the worst after at under a tenth of the worst before, or say why not. Break: put the old line back.
6. **Sight.** The mean step from a pixel to its neighbours in the middle half of the frame, on both scenes, before and after, beside the input's.
7. **Closed eyes are as they were.** `internal-hallucination.test.mjs` passes, and a frame behind the lids of four versions is equal to the byte before and after, but for a walker who is on it.
8. **At intensity 0 the draft gives the input,** all of versions 0 to 7.
9. **The time a frame takes,** in software, as the report's last table has it: not over 1.1 times today's. A machine six times slower must still pass each new test.
10. **The flash count** of the clip (`--scenes play:hillside`, versions 0 and 1). There is no limit to meet: count it and write it down.
11. **The tests that read the draft or these modules pass** (`grep -l 'deliriants-draft\|apparitions\|projections\|lib/people' web/tests/*.mjs tests/*.py`), and the quick ones of `CLAUDE.md`. A test that held the half, the drawn face or the grey shape is changed to hold what is wanted now, and the report names each one.
12. **CI on your branch passed,** read by you on your head commit.

## Not in this order

What else one might take a dark thing at the edge for. New walks or new people. A woman in a green jumper stands first in versions 0, 1 and 6. More that changes with the level when nobody is there.

## Report

As `.claude/agents/sn-builder.md` has it, in `docs/reports/FX-105.md`. Sheets before and after for each of the five, at the frames of DR-19's report, and one of all eight versions after. Say what each shows, what got worse, and what is left. Do not say whether it is like the real thing.
