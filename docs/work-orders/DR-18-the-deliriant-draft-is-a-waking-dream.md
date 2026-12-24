# DR-18: the deliriant draft, eyes open, is a waking dream and not a haunted house

> **Status 2026-12-24:** read against the code, mended from what the reader measured, not started. A trial: the owner sees old and new side by side before it replaces anything on `main`.

**Branch:** `dr-18`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours.

## Decides

At 1 the draft leaves a fifth of the light of the scene (0.20 on the room, 0.22 on the hillside, in linear light), four fifths grey and black at the edges, with smoke surging in, insects by the hundred, jolts and static. Those are a
horror film's means. The owner's word of 2026-12-24 (`docs/PROGRESS.json`): the state is vivid, looks and feels like real life, and is dreamlike and disorienting. Exaggerated horror-film things are not typical.

## Files

May touch: `web/profiles/deliriants-draft.json` (its open list, its `sound` list and `about`), the tests that hold its figures (listed below), `docs/PROFILES.md` where it describes the draft, `docs/reports/DR-18.md` and its folder.

May not touch: any effect's code. The `closed` list and `blinks`, which FX-91 changes at the same time on a branch of its own.

**Add no entry and remove none.** An effect's seed comes from its place in the list, so an entry more or less moves the people, the blinks and the misreadings of every version. Turn a thing off with 0.

## Do

The figures are where a trial by the reader started, at intensity 1. They read as a real room. Go on from them by eye, and scale the points between 0 and 1 to match.

1. **The room is a room.** `brightness-alteration.stops` -0.95 to about -0.25, `colour-suppression.greyness` 0.8 to 0.2, `dark-edge.darkness` 0.97 to 0.3, `contrast.amount` -0.18 to 0. Sight stays bad, as every source says: soft, more so at the edges, and warped.
2. **The smoke is a haze on the floor.** `visual-haze.density` 0.5 to about 0.2, `rise` 0. `dark-edge.surge` and `dark-edge.smoke` 0.
3. **Fewer things.** `swarm.amount` 0 at every intensity (it cannot draw a few: below 0.2 it draws dozens, half of them see-through). The insects of `apparitions` stay. `jolts.size` 0. `apparitions.blur` may go down to the room's own softness, about 1 pixel at 360 lines,
   so that what is not there is no softer than what is. It softens the people too, so look at them.
4. **What disorients is what changes unnoticed.** `peripheral-information-misinterpretation`: `amount` from about 0.25, `every` about 6 at 0.5 and 3.5 at 1. `object-alteration`: stronger at 0.5, and more in each blink (`patches`, `keep`). How often it can act is the blinks', which are not this order's.
   Both stay at 0 at 0.2, which a test holds.
5. **The sound is a house with people in it.** `static.amount` and `tinnitus.crackle` 0, and the `room` of the first `auditory-distortion` 0.2 at most. The voices, the step, the knocks and the heartbeat stay as AU-26 made them. The last `auditory-distortion` stays as it is: its tail is the one the owner kept.
6. No strength parameter falls from 0.5 to 1. Each figure is guessed and carries its `source`. The words of the `swarm` entry's source that `tests/test_document_words.py` reads stay.

## Known, and not this order's

- In a light room the near person stands out as a black, hooded shape. That is an order of its own (`docs/PLAN.md`). Show it as it is and do not hide it.
- A quarter of the near people have small red eyes, which no parameter turns off. The spiders are see-through.
- `long-shadows`, `twitches`, `projections` and the small dark walkers stay above 0 at 1, since tests hold them. Lower one where it reads as a horror film, and say which.

## Done when

- On stills of `web/scenes/room.jpg` and `web/scenes/hillside.jpg` at 640 by 360, second 5, version 0, intensity 1, held by a test in `web/tests/draft-deliriants.test.mjs`:
  - the mean linear light (Rec. 709) over the input's is 0.6 to 0.85 on both (the reader's trial gave 0.63 and 0.68);
  - with `apparitions`, `projections` and the misreading at 0, the mean difference from the input is at least 12 levels of 255 on both (the trial gave 17.4 and 19.4);
  - `dark-edge.surge`, `swarm.amount` and `jolts.size` are 0 at every intensity.
- These pass: `draft-deliriants`, `sound-told-apart`, `sound-scenes`, `sound-places` (two hashes to write again, near line 204, saying why), `live-sound`, `sound-page`, `voices-paced`, `swarm`, `apparitions`, `people`, `projections`, `moved-and-misread`, `one-follow`, `tests/test_draft_bars.py`,
  `tests/test_document_words.py`, and the quick Python tests in `CLAUDE.md`, "Checks". Crackle is held by `draft-deliriants.test.mjs` near line 153: change that check to what is there now, and say so.
- `node tools/sweep.mjs deliriants-draft` drawn and looked at. CI on the branch's head, read.
- A sheet of 0.25, 0.5, 0.75 and 1 on the room and on the hillside, old above new. One 30-second clip at 1, old and new, of `https://archive.org/details/nps-video-eise-red-guest-room` from 28 seconds in (public domain; `docs/reports/FX-45.md` has the file's address; not committed), with the flash count of each. A 12-second one would show one blink at most.
- `node tools/scene_sounds.mjs`: how much the draft changes each scene's sound, old and new. The loudness guard's tests pass.
- Looked at by you at full size. Say what still looks like a horror film, and what now looks like nothing at all.
