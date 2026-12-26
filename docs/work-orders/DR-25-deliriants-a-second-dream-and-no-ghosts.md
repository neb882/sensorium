# DR-25: deliriants: a second dream in most courses, no ghost between two places, a chair that fits a phone

> **Status 2026-12-26:** written, not started.

**Branch:** `dr-25`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Parts 1 and 3 are built to last. **Part 2 is a trial:** drawn and reported, and the main session chooses. Every figure is guessed.

The owner's word on this profile (2026-12-24) is what all three are for: a waking dream, vivid, that looks and feels like real life, dreamlike and disorienting, with nothing from horror films.

## Part 1: a second dream

The rooms behind closed eyes are the most vivid part of the profile, and only 36 in a hundred courses at 0.7 begin a second closed spell by second 24. In the open spell after the first, the hillside is often a hill and nothing more.

In `web/profiles/deliriants-draft.json`, the open `blinks`: `every` 15 (now 20) and `uneven` 0.2 (now 0.35). By a count from the page's own schedule 96 in a hundred courses then begin a second spell by second 24, and the eyes are open 7.3 of the 10 seconds at the top, against 7.6 today. `every` went from 14 to 20 on 2026-12-07 because blinks hid the people; `first` and the people who stand at a known second came after that. 12 and 9 were tried: 5.4 and 3 seconds with open eyes, refused.

| Check | How it is held |
|---|---|
| At least 90 of 100 courses at 0.7 begin a second closed spell by second 24, and in none are the eyes shut for more than half of seconds 10 to 20 | a test on the page's own `Schedule` over versions 0 to 255, with the draft's figures; it fails with today's |
| Nobody has less company than today | FX-105 and DR-22 moved who comes when to the blinks, so a new rhythm moves the people. Count, over versions 0 to 255 at 0.7, how long nobody is there with open eyes, today and new: the middle version, how many have nobody for 6 seconds or more on end, how many have nobody after the first blink. Today: 0.42 of the open-eyed time, 16 and 2. If it is worse, say so and stop before you change anything else |
| The people still stand where a look would find them | `whole-people`, `ordinary-people`, `people`, `paused-people`, `draft-deliriants`, `things`, `changed-things` pass. A figure that follows from the rhythm changes with its reason; a quality does not |

Commit and push this part with part 3, and read the CI run.

## Part 2, a trial: how one dream place becomes another

`internal-hallucination` changes the place in 2 seconds (`CHANGE`), from the sides inwards and first where the two are alike. Halfway it is a double exposure: two photographs through one another, with a see-through person in it (version 39 at 0.7, second 22, on `play:hillside`). For that moment it is a film effect, and nothing in it looks like real life. A dream changes places without anybody seeing it change.

Draw three ways, each behind a parameter that is 0 today:

1. **By things and not by light:** each part of the frame is of one place or the other and never both, with the border along edges that are in the pictures, and slow enough that one does not see where it is (4 to 6 seconds, begun while the view moves).
2. **By the view:** the view turns or goes past something near and dark, and comes out in the other place.
3. **By one thing:** the wall, the floor or the sky they share stays, and the rest is different when the view has moved on.

Whoever is there is either solid all the way through or gone before it begins. No blink inside closed eyes, no flash, no black.

Draw versions 39, 0, 3 and 13 at 0.7 with `--shut 14`, a frame every quarter of a second through the change, today and each way, each frame at least 480 wide, and one clip of 4 seconds of each in `out/`, watched frame by frame. Say which you would take, and whether any is better than today. Stop there: the main session answers in this session.

## Part 3: the chair on a phone

In an upright frame of 390 by 844 the chair stands across half the width, with the walker behind it, and nobody else is seen (the bedroom, versions 21 and 22 at 0.7). It comes in about a third of the open spells. `chairSize` in `web/effects/apparitions.js` goes by the floor's height in the frame alone.

In a frame narrower than it is high the chair takes at most a third of the width and stands to one side, so that the middle is free. It keeps its proportions and stands on the floor: where a smaller chair would hang in the air or stand nearer than its size says, it stands farther off instead. In a wide frame nothing changes, to the byte.

| Check | How it is held |
|---|---|
| At 390 by 844, 390 by 664 and 540 by 960, over 64 versions: the chair is at most a third of the width, wholly in the frame or cut by one side as today, on the floor, and clear of the middle fifth | a test without a browser where it can be |
| At 640 by 360 and 960 by 540 every chair has today's place and size | the same test |
| The people keep clear of it as they do in a wide frame | `chairAcross` and its tests |

Pictures: the bedroom, the living room and the hillside upright, four versions, before and after.

## Draw

With `docs/work-orders/DR-19/look.mjs --profile deliriants-draft`, always with `--scenes`, `--versions`, `--levels` and `--seconds`. A copy of the draft keeps every entry in its place and is named `deliriants-draft.json`, in a folder of its own.

## Report

`docs/reports/DR-25.md`, at most a page and a half, with at most eight sheets under 400,000 bytes each in `docs/reports/DR-25/`. Say first what is worse than today.
