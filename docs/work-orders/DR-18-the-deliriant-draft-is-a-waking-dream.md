# DR-18: the deliriant draft, eyes open, is a waking dream and not a haunted house

> **Status 2026-12-24:** written, not started. A trial: the owner sees old and new side by side before it replaces anything on `main`.

**Branch:** `dr-18`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** three hours.

## Decides

At 1 the draft is nearly a full stop darker, four fifths grey and black at the edges, with smoke surging in, insects by the hundred, jolts, static and a heartbeat. Those are a
horror film's means. The owner's word of 2026-12-24 (`docs/PROGRESS.json`): the state is vivid, looks and feels like real life, and is dreamlike and disorienting. Exaggerated
horror-film things are not typical. The owner has called the people of FX-90 good. They change only on evidence, in an order of their own.

## Files

May touch: `web/profiles/deliriants-draft.json` (its open list, its `sound` list and `about`), the tests that hold its figures, `docs/PROFILES.md` where it describes the draft, `docs/reports/DR-18.md` and its folder.

May not touch: any effect's code. The look of the people (see above). The `closed` list and `blinks`, which are FX-91's.

## Do

1. **The room is a room.** Less dark, less grey, less black at the edges, so that a viewer believes the place. Sight stays bad, as every source says: blurred near by, doubled now and then, soft.
2. **The smoke is a haze.** It lies on the floor and in corners, and does not surge in on a loop.
3. **Fewer things, each vivid and solid.** What is not there is seen more clearly than the room, which bad sight blurs. A few insects on a surface in place of hundreds, a spider now and then, people more often than either. Nothing pours out of anywhere.
4. **What disorients is what changes unnoticed.** Things moved, swapped or misread after a blink or a look away come earlier on the slider and more often (`object-alteration`, `peripheral-information-misinterpretation`). `jolts` are rare or gone.
5. **The sound is a house with people in it.** Voices in the next room, a step, a knock. The static, the heartbeat and the long tail of the room go down or out. The tail is kept if it is as a real room's: the owner kept it "as long as it's accurate".
6. No strength parameter falls from 0.5 to 1. Each figure is guessed and carries its `source`.

## Done when

- The tests that read the draft pass (`grep -l deliriants-draft tests/*.py web/tests/*.mjs`), and the quick Python tests in `CLAUDE.md`, "Checks". `node tools/sweep.mjs deliriants-draft` runs. CI on the branch's head, read.
- The mean light of the frame at 1, over the light of the input, on the room and on the hillside, old and new, in the report.
- At 1 the draft still differs plainly from the input: a sheet of 0.25, 0.5, 0.75 and 1 on the room and on the hillside, old above new, and one 12-second clip of the bedroom video at 1, old and new, with the flash count of each.
- `node tools/scene_sounds.mjs`: how much the draft changes each scene's sound, old and new. The loudness guard's tests pass.
- Looked at by you at full size. Say what still looks like a horror film, and what now looks like nothing at all.
