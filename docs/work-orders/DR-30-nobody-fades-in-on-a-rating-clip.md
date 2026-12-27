# DR-30: nobody fades in on a rating clip

> **Status 2026-12-27:** being built by the main session on the session branch.

**Branch:** the session branch.

## Why

A rating clip has the draft's `blinks` taken out. Without them `apparitions` did not know that the eyes were open, and used its older way: whoever stands
came out of a haze over 2 to 4 seconds. On the main page the same person comes while the lids are shut, or within 0.3 seconds. So a rater would have judged a
see-through person, with the chair's legs showing through their back, that no visitor sees. It was so before DR-29. DR-29 made it plainer, since a
person in a coloured shirt who fades in reads as one picture laid over another. The reviewer of DR-29's moving pictures found it.

| Over 2,000 versions, in the seven seconds | Before | Now |
|---|---|---|
| Seconds in which a person who stands is half there, median | 1.7 | 0.2 |
| Clips whose first frame has one half there | 783 | 77 |
| People who stand and people who walk, a clip | 1 and 1 | 1 and 1 |

No rater has the clips yet, as far as is known. The owner has left such choices to the main session ("Do what you want", 2026-12-27).

## What

1. `clip` of `web/lib/api.js` takes `eyesOpen`. With it the session tells the effects that there is no shut (`shuts` gives none), as the main page does between two blinks far
   apart. Without it nothing changes.
2. The rating page asks for its clips so (`clipOf` of `web/rate.js`).
3. The effect, the drafts and the rating sets stay as they are. The main page draws what it drew: `blinks` is on at every level at which somebody comes.

A person who comes into view before open eyes does so in 0.3 seconds. That is the page's own rule for one whose time falls near no blink (FX-93, guessed).

## Checks

- `web/tests/rate-frames.test.mjs`: in four versions of the deliriant side nobody is half there for more than 8 frames of a 24th of a second, and somebody stands
  there wholly at the end. Without the change it fails at 35 frames.
- `web/tests/rate-picks.test.mjs`: every clip the page plays is asked for with `eyesOpen`.
- Clips in both places are looked at frame by frame as somebody comes.
