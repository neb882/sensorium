# FX-102: somebody at the top of DMT

> **Status 2026-12-25:** built and merged after two rounds (`docs/reports/FX-102.md`).

**Branch:** `fx-102`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

It can go before or after FX-100, WB-72 and AU-29. It shares two files with them: `tools/ci_seconds.json`, and `web/profiles/dmt-draft.json`, where AU-29 changes `sound` and this order `geometry`. Whoever is second brings the other in by a merge.

## Decides

Nobody is there. Versions 0 to 15 of the DMT draft were drawn on the hillside at 0.95, five moments each from second 10 to 20 of the page's 30, and looked at. There are gates, wells, webs and floors, all deep and jewelled. Nothing looks back.
The nearest thing is the kind of place called `eyes`: dark ovals side by side, with no lid, no pupil and no gaze.

- 45.5 percent of 1,719 reports name beings (`docs/REFERENCES.md`, "Beings"; checked).
- In the second Symmetric Vision replication one fills the middle from second 108 to 140, the same left and right, with eyes, a mask, jaws and feelers (`docs/REFERENCES.md`, "What the Symmetric Vision replications show"). Its parts swell and change into other parts, and it never holds still.
- The old drawn being went out of the draft with FX-77, when the places became spaces in three dimensions. Nothing took its part.

After this order somebody comes out of the place in some of the stays at the top. It is made of the place's own matter: rings of beads round eyes, and each bead has rings and beads of its own. It swells out of the depth, opens its eyes, looks to the side, finds the viewer, blinks, turns from one face into another, shuts its eyes and goes back in.

**A trial was built and looked at.** It is `docs/work-orders/FX-102/trial.diff` (`git apply --directory=web docs/work-orders/FX-102/trial.diff`), about 430 lines, 310 of them the new file. Take the file out of the repository in your last commit. Every figure under "Done when" is from it.
It has no tests and no documents, and step 3 names its faults. This order holds without it.

The verdict on it, by the planner's eye alone: it reads as somebody at once, in all four drawings of a look, and not as a toy. It does not look like a mask from a shop or a face from a horror film. Nobody has rated it.

### How it is made, and why so

- **One distance field beside the place's own.** So it stands in the same light, haze, palette and drawing, and changes with them at every change of look. Nothing is laid over the picture.
- **A face is a table.** Up to seven domes, each with an eye that has a size, an opening and a slant. One face becomes the next by moving the domes. There are five: `mask`, `pair`, `one`, `long`, `many`. The seed gives each being a figure of its own over them: how wide and tall it is, how its eyes slant and open, how fine its beads are, which small dome it lacks, how many feelers it has and how far they bend.
- **The skin is worked out from the distance to the eye's opening.** Rows run round it, wider outward: a thin cord, beads, then beads or petals.
- **The eye is made of beads too, about a pupil that goes in, ring within ring.** [Two earlier tries failed here. With flat scales and a round white light it was a cartoon. With a smooth ball it was a doll.] It is set behind its opening as the viewer sees it, so it never pokes through a lid.
- **The place stands back from it.** What is there is moved outward, and nothing is cut. [Cut open, the place showed its raw inside.]
- **Its stay is flown straight and level, and a place that goes round the middle is turned by a quarter.** So all nine kinds of place are the same left and right while it is there. The pace, the shape, the light and the colours of the place stay what they were.
- **In an upright frame it is smaller and narrower,** so that both eyes are in the picture of a phone. [At first they stood outside it.]
- **It has a shader program of its own.** The place's program stays the same text to the letter, so a stay with nobody in it costs and shows what it does today. [With both in one program three numbers in 21,168 moved by a ten-millionth, and test 23 failed.]

## Files

May touch:

- new `web/lib/being.js`; `web/lib/fractal-space.js`; `web/effects/geometry.js`; `web/lib/gpu.js`, one line: a uniform of four numbers
- `web/profiles/dmt-draft.json`: `beings` in the open list's `geometry`, a sentence in its `source` and one in `about`
- new `web/tests/geometry-being.test.mjs`; `web/tests/geometry-space.test.mjs`, only a check that reads the draft and meets a stay with somebody in it; `tools/ci_seconds.json`, only the new file
- `docs/EFFECTS.md` (the `geometry` entry), `docs/page/prototypes.md` (its row), `docs/reports/FX-102.md` and its folder

May not touch: which place a stay shows, its colours, its looks or its length; `spaceLookOf`, `LOOK_PALETTES`, `FAMILIES`; `web/tests/fractal-space-before.mjs`; the drawn `face`; the `closed` list; the blinks; the sound; the other drafts; the flash code; the Python; `web/app.js`; `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

1. **The being.** Apply the trial, or write it anew from the list above. Read `web/lib/being.js` whole first.
   - `presenceOf` gives how far it is out, 0 to 1. It comes in at most 1.7 seconds and goes in at most 1.5, and in a short stay in a third and a quarter of it.
   - `beingOf` gives the uniforms, from the seed, the stay, the seconds into it and its length, and from nothing else. A frame reached by scrubbing is the same as one reached by playing.
   - `visitOf` in `geometry.js` says when a stay came whole on show and for how long. Stays in a row that show the same place count as one. A dissolve and a cover are left out at both ends.
   - **The trial has one fault that must go first.** It flies level, stills the roll and the sway and turns the place by a quarter for the whole of a stay with somebody in it, and `visitOf` says so as soon as `places` is above 0. So the picture cuts hard as the intensity crosses 0.8, on the come-up, on the come-down and under the slider, in every version whose being is in the stay on show there. [At second 8.4, with `sinceTop` -1.6 and `topLasts` 10, the whole draft at 320 by 180 moved by 70 levels in the mean between 0.7999 and 0.8001 in version 10, and by 59 in version 17. Today it moves by 0.03 and 0.02.]
     Weigh the level flight, the stilled roll and sway and the quarter turn by one share. It is 0 where `places` is 0 and wherever the stay is not on show (before it came, and from its end on), rises with `places`, and eases in and out over about a second inside the visit. It never switches. Somebody comes only once it is whole.
   - Its random numbers have streams of their own, 4438 and 4439. [So no version's places move. By this stream version 0, which a visitor meets first, has somebody in its second stay.]
2. **The draft.** `beings` 0.45, the share of the stays that have one (guessed). [Two in three versions then have somebody in them. The lids of DMT are down for about half of the top once FX-100 is in, and with that 45 versions in 100 show somebody for a second and a half or more with the eyes open. That is the share of the reports.]
   The words of `about` say it plainly, such as: "In many versions somebody comes out of the place, looks round for you and goes back into it."
3. **Mend what the trial leaves.** Look at 1280 by 720, one at a time, and stop when the time for it (an hour) is gone:
   - **While one great eye splits in two,** the two pupils' rings meet in a hard seam in the middle (version 19 at second 19.05).
   - **At 1280 by 720 the beads carry a grain of single dots** (version 17 at 13.2). Their small rings fade out of the colour where they are finer than a pixel, but not out of the relief.
   - **The feelers** read as arms where the ground is even (versions 3, 10 and 17), and as heaps of beads where it is busy (versions 6 and 21). In a short stay they are hardly out before they go in.
   - **A neighbour covers part of a side eye,** which leaves a dark three-cornered bit (version 28, the upper pair).
   - **The middle of a change** is crowded for a few frames where three domes pass through each other (version 0 at 19.0).
   - Leave the hard level line at the middle height, left and right, in a flower or a star (version 0 at 20.2). It is a flat wall of the place, light above and dark below, and it stands level because left and right match.
4. **Its program is made ready with the first place that is drawn,** where `beings` is above 0, by drawing with it once on a few pixels nobody sees, as the trial does. [Made ready when it is first needed, it holds the picture still at the very moment somebody comes: 2 seconds in software here. A browser makes a shader ready only as it is drawn with.] Say in the report how long the first place then takes, and with today's page beside it.
5. **Tests, documents, report.**

If time is left, stop. A mouth, a sound and beings behind closed eyes are orders of their own.

## What would be wrong

A cartoon: a white of the eye, a round highlight, an outline. A horror film: teeth, blood, a scream, a human face. A picture of an eye pasted on the place, lit otherwise or in other colours. Lines with nothing between them. [The owner rejected wire frames as shopping carts.] Somebody who holds still, or who is simply there at a cut and simply gone. A place cut open round it. The same face in every version.

## Done when

Each check was tried on the trial. The seconds are the course's, on the hillside, at 0.95, with `sinceTop` and `topLasts` given as the page gives them.

| Check | Today | The trial |
|---|---|---|
| Versions 0 to 31 that have somebody at the top, and for how long at half presence or more | 0 | 24 of 32, 4.2 seconds in the mean |
| The same over 1,000 versions | 0 | 685, 4.0 seconds. The test holds 600 to 760 |
| Versions of 1,000 that show it, at half presence or more, for 1.5 seconds or more while the page's lids are open (`shutOf`'s `shut` under 0.5), by the blinks' own schedule on the course's clock | 0 | 449. The test holds 400 to 510 |
| How long its first eyes are open (`uLid0.y` above 0.15) and on the viewer (both figures of the gaze within 0.1), in the mean of the stays that have one | 0 | 1.9 seconds. The test holds 1.5 or more |
| Left and right alike, over the stays of versions 0 to 31, at the second each looks at the viewer (the figure below) | 1.03 in the middle, 0.85 the least | 0.25 in the middle, 0.49 the worst. The bar: 0.35 and 0.6 |
| Before a stay is whole on show, and at its end | | every dome's radius is 0 |
| The most any dome moves or swells between two frames, at 24 a second, in the being's own units, over domes whose radius is above 0 in either frame | | 0.15. The bar: 0.2 |
| Versions 10 and 17 at second 8.4 (`sinceTop` -1.6, `topLasts` 10), the whole draft at 320 by 180: the mean difference between intensity 0.7999 and 0.8001. The same on the come-down, for a version whose being is in the last stay | 0.03 and 0.02 | 70 and 59: the fault named in step 1. The bar: under 1 |
| The most the mean light of a frame differs from the next, from 1 second before the share begins to rise to 1 second after it is whole, in ten versions | | not measured. No more than twice today's in the same seconds |
| The nearest it comes to the view | | 0.71 units. The bar: 0.5 |
| The place's program | | the same text as before. Tests 1 and 23 of `geometry-space.test.mjs` pass as they stand |
| The place's own figures in a stay with somebody in it, against the same stay without | | all the same but the bend, the lean, the bank, the roll, the sway and the ends of the way |
| Stays with nobody in them, and intensity 0 and 0.6, through the whole draft at 640 by 360: versions 0, 1 and 5 at seven moments | | the same bytes as today in all seven |
| Most flashes in a second, the top's 10 seconds at 24 frames a second and 320 by 180 | version 0: 6.5, version 16: 6.0 | 6.5 (in the stay before anybody comes) and 4.0 |
| Milliseconds for the space alone, 800 by 450, drawn in software, the least of four, seven versions | 647 | 1,338 where somebody is there, 1.7 to 2.8 times. The bar: 2.3 times in the mean. 1.0 times where nobody is |
| Milliseconds for the whole frame at 1280 by 720, in software, eleven frames of three versions | 4,260 | 5,710 where somebody is there, 1.3 times |
| Texture reads a pixel (`cost.test.mjs`) | 577.2 | 577.2 |
| In a frame of 390 by 844 both pupils, or the one, are whole in the picture (versions 0, 4, 10, 17, 27 and 30) | | in all six |

**The figure for left and right.** The frame at 640 by 360 is taken down to blocks of 8 by 8 pixels. The mean difference from its mirror image is divided by the mean difference from itself moved sideways by a seventh of its width. 0 is the same left and right, and about 1 is no likeness at all. What is left in the trial is the gaze, which goes a little to one side, and the wet light on the eyes.

**Sheets, looked at and committed** under `docs/reports/FX-102/`, each a JPEG under 400,000 bytes:

- every stay with somebody in it of versions 0 to 31, at the second it looks at the viewer, and beside it the same moments today
- version 0 every 0.2 seconds from 16.6 to 20: it comes, looks aside, finds the viewer, splits, shuts and goes
- version 16 every 0.35 seconds from 10 to 16.7, a whole stay of the longest kind
- two frames at 1280 by 720
- six upright frames at 390 by 844: both eyes, or the one, are whole in the frame
- a stay of 14 seconds, with no course

Say of each sheet what you would change.

**Tests:** new `geometry-being.test.mjs`, which holds the rows above that a test can hold, and that `beings` 0 gives the bytes `beings` left out gives, that the same frame drawn twice and out of order gives the same bytes, and that intensity 0 is the input. Break the code once for each of the last three, as `CLAUDE.md` says.
Then `node --test` on `geometry-space`, `geometry`, `geometry-worlds`, `geometry-forms`, `cost`, `draft-dmt`, `version`, `opens`, `still-clip` and `lost-graphics`, the quick Python tests in `CLAUDE.md`, "Checks", and `tests/test_profile.py`. CI on the branch's head, read.
On the trial the whole of `geometry-space` (42), `geometry-worlds` (17) and `draft-dmt` (35), the DMT line of `cost` and `sensorium check` on the draft pass with no test changed. Two checks of `version` ran out of their 15 seconds on a full machine and passed when run again, today's page and the trial alike. The other files named here were not run on it.

No graphics card was tried. Where the worker on the owner's computer is free, the space alone with somebody and without is worth a line from it.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/FX-102.md` with the table above filled for what you land. Give the flash counts as they are. [The owner's word is no further work on flashing. The count goes with the clip.] Say plainly what still reads as a heap of beads and not as somebody.
