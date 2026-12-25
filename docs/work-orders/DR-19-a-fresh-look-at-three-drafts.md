# DR-19: a fresh look at psilocybin, LSD and the deliriants

> **Status 2026-12-25:** done: three reports in `docs/reports/DR-19/`, five findings each. FX-105 to FX-108 mend them.

**Branches:** `dr-19-psilocybin`, `dr-19-lsd` and `dr-19-deliriants`, each from `ccr-3336c323-o8d9o0`. **For:** three builders, one a draft, each in a cloud session of its own, on Opus 5.6. **Budget:** three hours each.

## Decides

What is worth doing next to each of these three drafts. Since 2026-12-22 each has had a dozen orders or more: heavier tops, closed eyes, people, things, after-images, relief. Every one was looked at for its own part. Nobody has looked at the whole since, as a visitor meets it.

**Nothing lands from this order.** What comes out is a report with pictures, at most five findings a draft, the two best of them tried. The main session reads it and writes the orders. DMT and ketamine are left out: FX-103 and FX-104 are changing them.

## What the look is held to

In this order, where they differ:

1. **The owner's words,** in `docs/PROGRESS.json`, `decisions_in_force`. For these three, in short:
   - Psilocybin is organic, round and earthy. LSD is angular, electric and sharply defined. With the eyes open neither moves a colour far off its source: colours pop, and do not turn into others.
   - Behind closed eyes any colour may come. LSD's stop short of neon.
   - At 1 both are a heavy level.
   - The deliriants are a waking dream: vivid, as real as the room, disorienting. Nothing from a horror film. About half the people are ordinary and seen from behind or the side, the others dark and without a face. No glowing eyes, no hood, the hat rare. The owner said they look good: they change only on people's own replications or sourced reports.
   - No profile weakens an effect from 0.5 to 1 (`tests/test_profile.py` holds it).
   - Sound stays as it is for now. This look is at the picture.
2. **The references,** `docs/REFERENCES.md`: for psilocybin and LSD the sections on video 1, video 6 and video 7, the fourth batch, and "Behind closed eyes". For the deliriants "What a second model saw and heard in the two deliriant rooms", video 5, and the two reports `docs/research/people-who-are-not-there.md` and `docs/research/things-that-are-not-there.md`.
   Where makers differ, `decisions_in_force` says whose replications weigh most.
3. **`docs/SUBSTANCES.md`,** what the pages say sets each apart, and the bar of the draft in `docs/PLAN.md`.

Your own eye finds what is weak. It is no evidence that a thing is like the real one, and the report never says so.

## Do

1. **Draw before you read.** `docs/work-orders/DR-19/look.mjs` draws a draft as the page plays it: the default course of 30 seconds, one frame after another through one session, so that lids shut, people walk, things change and trails lie behind what moves. The comment at its top has its options. Nothing else will do with the eyes open: `window.sensorium.render`, `tools/compare.mjs` and FX-103's `draw.mjs` draw a lone still, in which people stand frozen and nobody blinks. Draw, at 960 by 540 where nothing else is said:

   | What | Level | Versions | Scenes | Seconds of the course |
   |---|---|---|---|---|
   | Versions | 1 | 0 to 7 | hillside, room | 3, 8, 15, 22, 27 |
   | Levels | 0.3, the opening level (0.5 for psilocybin and LSD, 0.7 for the deliriants), 0.85, 1 | 0, 1 | hillside, room, moss | 15 |
   | Other scenes | the opening level and 1 | 0, 1 | `web/scenes/dream/street.jpg`, and a dim room: one of `tools/scenes.py`'s, darkened by you | 8, 15, 22 |
   | Eyes shut by the button at 14 (`--shut 14`) | 1 | 0 to 3 | hillside | 14.5, 16, 20, 26 |
   | Motion (`play:hillside`, `--run 6`) | 1 | 0, 1 | the page's own clip | 12 to 18 |
   | Large | the opening level and 1 | 0 | hillside at 1280 by 720, and an upright cut of the room at 390 by 844 | 15 |

   A psilocybin frame takes about 2 seconds in software, an LSD frame 1 and a deliriant frame a half. So for psilocybin and LSD draw the versions, the levels and the other scenes with `--fresh 1 --fps 4`, which starts a second before each frame that is kept. For the deliriants draw whole courses: a thing changes behind a blink only then. Once, hold a frame of yours beside the same second of the page's own save (`tools/page_clip.mjs --rise 10 --fall 10 --frames DIR` on a 30-second clip), and say in the report whether they agree.
2. **Look at each at full size, one at a time,** and write down what you see before you read what the effects are meant to do. Ask of each: What would a stranger say this is? Is the drug's own mark there (the first list above)? What looks like a filter, a sticker or a fault? Do two versions differ in more than their noise? Is 0.85 a step on from the opening level, and 1 from 0.85? Go through the motion frame by frame: does anything pop, swim against the ground, or stop dead?
3. **Then read** the three sources above for your draft, the draft's file whole, `dead_ends` in `docs/PROGRESS.json` and the open lists of `docs/PLAN.md`. A finding that is on one of them already is worth telling only with something new.
4. **Choose at most five findings,** the ones a visitor would notice most. For each: what is seen, where (version, second, level, scene, so that it can be drawn again), how often over the versions, the cause in the code or the draft (shown by turning it off or up, not guessed), and what is worth doing.
5. **Try the best two.** A change to the draft's values or a small change to an effect, before and after side by side at the same frames. Say what it costs (the milliseconds in the middle that `look.mjs` prints, before and after), the most flashes in a second of the six seconds of motion (`uv run sensorium flash DIR --fps 12`: told, and nothing is held to it), and what got worse.
6. **Say what is good,** in a few lines with a frame each: what the next orders must not lose.

## Files

On your own branch only: `docs/reports/DR-19/NAME.md` (psilocybin, lsd or deliriants) and in `docs/reports/DR-19/NAME/` the sheets, each a JPEG under 400,000 bytes, twelve at most, `trial-1.diff` and `trial-2.diff`, and your own drawing script if you needed one. No change to the page, the drafts, the tests or any other document is committed. The trials stay as diffs.

No sheet shows a real person, with or without a face, and no scene comes from outside the repository. No file names a deliriant: run `tests/test_rules.py` before you push, and read your two diffs for it, as the test does not.

## What would be wrong

A list of everything. A finding from a frame that the page never draws. "Too subtle" with no frame beside it that is not. A trial shown at the one frame where it works. A finding that asks for what the owner has turned down: neon, a mirrored whole scene, horror, a hue that turns far from its source with the eyes open, work on flashing.

## Done when

The report holds, for its draft: the table of what was drawn; at most five findings in the form of step 4, worst first; two trials with their sheets; what is good; and what you could not see (a graphics card, a phone, a clip with sound). Another reader can draw every frame it names from what is written. CI has read the documents on your head commit, and you have read its conclusion.

## Report

The form in `.claude/agents/sn-builder.md`, with the five findings in one line each, so that the main session can choose from the message alone.
