# DR-25: deliriants: a second dream in most courses, no ghost between two places, a chair that fits a phone

> **Status 2026-12-26:** part 1 built and taken; part 3 decided (no chair in an upright frame); part 2 under way.

**Branch:** `dr-25`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Parts 1 and 3 are built to last. **Part 2 is a trial:** drawn and reported, and the main session chooses. All three are done, whatever comes of one of them. Every figure is guessed.

The owner's word on this profile (2026-12-24) is what all three are for: a waking dream, vivid, that looks and feels like real life, dreamlike and disorienting, with nothing from horror films.

## Part 1: a second dream, and no less company

The rooms behind closed eyes are the most vivid part of the profile, and only a third of all courses at 0.7 begin a second closed spell by second 24. In the open spell after the first, the hillside is often a hill and nothing more.

**What is wanted:** in `web/profiles/deliriants-draft.json`, the open `blinks` with `every` 15 (now 20) and `uneven` 0.2 (now 0.35). `every` went from 14 to 20 on 2026-12-07 because blinks hid the people.

**By itself that costs company,** since who comes when was fitted to today's rhythm (FX-105, DR-22). Counted over versions 0 to 255 at 0.7 with `DR-25/gaps.mjs`, whose head says what it counts:

| `every` and `uneven` | second closed spell begun by second 24 | nobody with open eyes for 6 s or more on end | nobody after the first blink |
|---|---|---|---|
| 20 and 0.35, today | 86 | 16 | 2 |
| 15 and 0.2 | 243 | 34 | 21 |
| 16 and 0.2 | 207 | 24 | 7 |
| 17 and 0.2 | 159 | 22 | 3 |

So the second half of this part is **who comes when** (`web/effects/apparitions.js`: the two streams, `stayOf`): the people follow the new rhythm, so that somebody is there after the lids open. Their looks, sizes, gaits and kinds do not change. If that is not had without more people than today at once, take 17 and 0.2 and say so.

| Check | How it is held |
|---|---|
| In at least 230 of versions 0 to 255 at 0.7 the lids of the second blink have begun to close by second 24 (`shutOf(...).spell >= 1`, the values of `blinks` taken at 0.7) | a test on the page's own `Schedule` with the draft's figures; it fails with today's. With 17 and 0.2: at least 150 |
| In none are the eyes shut for more than half of seconds 10 to 20 | the same test (today 2.9 s at worst; 3.7 s at 15 and 0.2) |
| Company is no less than today: 16 and 2 in the table's last columns, or fewer, and the middle share of open-eyed time with nobody no more than 0.42 | `node --no-warnings docs/work-orders/DR-25/gaps.mjs WORKTREE 0.7 256`, today and new, in the report |
| The tests of who is there use the draft's rhythm | `whole-people.test.mjs` writes 20 and 14 over it (near lines 85 and 149) and `things.test.mjs` 20 and 0.35 (near 73, 637 and 721), so they cannot see a new one. They take the draft's own. Their limits stay |
| The rest | `ordinary-people`, `people`, `paused-people`, `draft-deliriants`, `changed-things`, `press-lids`, `blinks` pass. A figure that follows from the rhythm changes with its reason; a quality does not. The `source` of `blinks` gives the new open stretches |

Commit and push this part with part 3, and read the CI run.

## Part 2, a trial: how one dream place becomes another

`internal-hallucination` changes the place in 2 seconds (`CHANGE`), from the sides inwards and first where the two are alike. Halfway it is a double exposure: two photographs through one another, with a see-through person in it. For that moment it is a film effect, and nothing in it looks like real life. A dream changes places without anybody seeing it change.

**See it first:** version 39 at 0.7 on `play:hillside`, without `--shut`, from second 21.8 to 23.8, which is the second blink's change. Take today's draft for this part, so that part 1 does not move it.

Draw three ways, each behind a parameter that is 0 today:

1. **By things and not by light:** each part of the frame is of one place or the other and never both, with the border along edges that are in the pictures, and slow enough that one does not see where it is (4 to 6 seconds, begun while the view moves).
2. **By the view:** the view turns or goes past something near and dark, and comes out in the other place.
3. **By one thing:** the wall, the floor or the sky they share stays, and the rest is different when the view has moved on.

Whoever is there is either solid all the way through or gone before it begins. No blink inside closed eyes, no flash, no black.

**There are two kinds of change:** the first of a spell goes from the viewer's own scene to a place, and the later ones from place to place. Draw both, with the button held (`--shut 8`), in versions 39, 0, 3 and 13 at 0.7; the seconds come from `changeAt`. A frame every half second through the change, today and each way, each frame at least 480 wide, and one clip of 8 seconds of each in `out/`, watched frame by frame.

In a blink of its own the lids are shut for about 5 seconds and the change begins 2 to 3 seconds in, so a slow way does not fit there as it stands. Say how the way you would take fits a blink. Say whether any is better than today. Stop there: the main session answers in this session.

## Part 3: the chair on a phone

In an upright frame of 390 by 844 the chair takes from 55 to 84 in a hundred of the width, over 64 versions, with the walker behind it, and nobody else is seen (the bedroom, versions 21 and 22 at 0.7). It comes in about a third of the open spells.

In a frame narrower than it is high the chair takes at most a third of the width and stands to one side, so that the middle is free. It keeps its proportions and stands on the floor, so it is farther off. In a wide frame nothing changes, to the byte. Three places in `web/effects/apparitions.js` have a part in it: `chairSize`, which goes by the frame's height alone and must be given its width and which chair it is; `chairAcross`, whose places reach into the middle of a narrow frame; and the least height of its feet in `chairNow` (`LEAST_FEET`), which would pull a farther chair down again and holds in wide frames only.

| Check | How it is held |
|---|---|
| At 390 by 844, 390 by 664 and 540 by 960, over 64 versions: the whole chair is in the frame, as today, its whole width (both `sides` times its size) is at most a third of the frame's, and it is clear of the middle fifth | a test without a browser where it can be |
| It stands where its size says: its feet are where the camera's rule puts a chair of that size, `line` times the height and 0.975 * 0.932 * 1.75 / 1.1 times its size below it | the same test |
| At 640 by 360 and 960 by 540 every chair has today's place and size | the same test |
| It stands clear of the people, as `chairAcross` chooses its place today | its tests |

The open-eyed scene has no known floor, so a farther chair can stand on furniture. Look for it in the pictures (the rack in the bedroom, the sofa and the table in the living room) and say how often it is wrong. If it is wrong more often than today, say so first: no chair in an upright frame is then the better answer, and the main session chooses.

Pictures: the bedroom, the living room and the hillside upright, four versions, before and after.

**Decided on 2026-12-26, from the report's sheets:** indoors the farther chair stood on the sofa, the table or the rack in all 8 frames, and today's in none. So there is **no chair in a frame narrower than it is high.** What only the smaller chair needed comes out again, nobody keeps clear of a chair that is not drawn, and a square frame keeps its chair. The checks above give way to these: no chair at 390 by 844 and two more upright sizes over versions 0 to 63 at 0.7 and 1, and the same chair as before, to the byte, at 640 by 360 and 960 by 540.

## Draw

With `docs/work-orders/DR-19/look.mjs --profile deliriants-draft`, always with `--scenes`, `--versions`, `--levels` and `--seconds`. A copy of the draft keeps every entry in its place and is named `deliriants-draft.json`, in a folder of its own.

## Report

`docs/reports/DR-25.md`, at most a page and a half, with at most eight sheets under 400,000 bytes each in `docs/reports/DR-25/`. Say first what is worse than today.
