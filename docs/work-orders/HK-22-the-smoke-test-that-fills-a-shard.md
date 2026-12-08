# HK-22: the "not over smoke" test, which takes 26 of a shard's 35 minutes

> **Status 2026-12-08:** written by the main session from FX-68's report and CI run 48097456921; read by a reader (eight findings, written in below: the count of decisions, a check that could not fail, the stride's trap, the box's carried state, the time on CI, the break's wording, the documents); a builder started on `hk-22` at 16:32; built (`docs/reports/HK-22.md`), CI passed on 2c47890 (run 48113513782, the test 57.5 seconds), merged into the session branch at 17:27; `main` after CI.
> **2026-12-08:** for a builder on the page's tests. One round. A small report file: `docs/reports/HK-22.md`.

## Why

`web/tests/moved-and-misread.test.mjs` has a test from FX-67's second round, "not over smoke: over an even wall the draft
draws no misreading for 41 seconds; over a dark box it draws one on the box" (line 251). In CI run 48097456921 (`fx-68`'s
c075f47) it took 1,559.6 seconds in `browser (1)`. That job took 32.5 minutes of its 35. The next slowest tests in that
shard took 730 and 420 seconds (the rating page's two-set sittings), and they run beside it.

The FX-68 builder found that adding one test file moves every later file to the next shard (`node --test-shard` deals
files out by their place in a sorted list), and that this test can then push a shard past its 35 minutes. It kept its
own checks in an existing file to avoid that. The next order that adds a test file may not be so careful.

## What the test does and costs

- It draws every frame of 41 seconds at 24 frames a second, 984 frames a run, through three effects
  (`brightness-alteration`, `dark-edge`, `peripheral-information-misinterpretation`).
- At 360 lines it makes 4 runs, at 720 lines 2 runs, each over an even wall and over a dark box: 12 runs, 11,808 frames.
- The reader timed one run on this machine: about 22 to 27 seconds at 360 lines (25 ms a frame) and 81 to 83 at 720 lines
  (83 ms a frame). The 12 runs make about 530 seconds here, against 1,559.6 on CI, so CI's runner is about 3 times
  slower on this test. The 720-line runs are 62% of the cost.
- The misreading effect decides where to draw only on the first frame of a misreading
  (`web/effects/peripheral-information-misinterpretation.js`, `apply`, the branch `current === null || current.number !==
  number`). Its schedule is a pure function of the seconds (`schedule.event`, `startsOf`). The test runs at intensity 1,
  where the deliriant draft's `every` is 4 (`web/profiles/deliriants-draft.json`, `[[0,14],[1,4]]`), with `hold` 1.8 and
  `snap` 0.2. So a 41-second run holds 9 to 11 decisions (the seeds the test uses give 9, 10 or 11), the first at 1.5
  seconds; its first drawable frame is the one after, since the envelope is 0 at the start.
- `dark-edge` (`web/effects/dark-edge.js:99-108`) and `brightness-alteration` (`:75-76`) are pure functions of
  `info.seconds` and their values, and the test's profile has no swell. The input the misreading effect decides from at a
  second is the same however that second is reached.
- What carries from frame to frame is in the misreading effect. `see(info)` (lines 582-592) forgets `kept` and `before`
  unless a frame follows the last by one index and at most `MAX_GAP` seconds (0.25, `web/lib/follow.js:51`, compared with
  `<=`).
- Over the box only misreading #0 is ever drawn. A window within `AWAY` of the height (72 pixels at 360 lines) of `before`
  is skipped (line 174), and `before` is set from the window last drawn (line 619). So after #0 lands on the box, every
  later decision finds no window, and `seen.drawn` stays null (it is set after `if (!w) return`, line 628). The reader ran
  the box at 360 lines: one draw, number 0 at 60, 180, at frame 37, 40 or 42 by stride.
- Over the even wall the code draws nothing, so the test's `console.log` lines print "0 drawn" however few frames it draws.

## What to do

1. Time the test alone here (`node --test --test-name-pattern="not over smoke" web/tests/moved-and-misread.test.mjs`)
   and each of its 12 runs, so the report says where the time goes.
2. Let the test read every decision, not only the ones that draw. Add to the effect's `seen` a record of each decision:
   for example `seen.decided = { number, found }`, set on the frame a misreading is decided, `found` true when a window was
   found. This is the only change to the effect allowed, and it must not move a pixel the page draws: the effect's other
   tests pass unchanged.
3. Make the test cost far less while it proves the same things, and more:
   - **Over the even wall**, at 360 and 720 lines, for each run it makes now: every decision in 41 seconds is read
     (9 to 11 a run, by `startsOf`), and none finds a window. Here nothing carries between frames, so the test may draw
     only the frames round each decision: the frame the 24-a-second run decides on, and enough frames before it to keep
     `see()`'s chain (each at most `MAX_GAP` after the last, one index on).
   - **Over the dark box**: each run draws at least one misreading, every one with its middle on the box, and the next two
     decisions are read and find no window because of `before`. Here `before` must be kept as play keeps it, so the run
     is continuous from its start to past decision 2 (about 12 seconds), with no gap over `MAX_GAP`. It may draw fewer
     frames a second than 24, at most a stride of 5 frames (0.208 seconds). A stride of 6 is exactly `MAX_GAP`, and a
     rounding error in `(i + 6) / 24 - i / 24` breaks the chain for some start frames.
   - Each run decides on the same frames it decides on now, at 24 frames a second, or the report says which differ and why
     the claims hold.
4. Show the test still catches what it was written for. Set `steps = null` at the top of `windowOf` (which also skips the
   check that the window's ring lies in the frame). With the test as it is now and as it is after, the even wall then draws.
   Report that both fail, and, with the break in place, the numbers drawn over the wall at 24 frames a second and at the
   new sampling, side by side: they are the same, or the report says why not. Then restore it.

## Checks

1. The test's time alone here, before and after, three runs after.
2. The decisions of every run, before and after: their numbers and `found`, and the misreadings drawn (number, kind,
   middle). Over the wall, every decision in 41 seconds, none found. Over the box, decision 0 found and on the box, decisions
   1 and 2 not found.
3. Step 4's break fails the test before and after, with the side-by-side numbers.
4. `node --test web/tests/moved-and-misread.test.mjs` passes whole, here.
5. The quick Python tests (`CLAUDE.md`, "Checks").
6. CI on the pushed commit: the run's conclusion and head SHA in the report, and this test's `duration_ms` in its shard.
   Aim: under 3 minutes on CI's runner, about 60 seconds here. If it is missed, say so with the figures.

## Bounds

- `web/tests/moved-and-misread.test.mjs`, with its header comment (lines 23-30, which say "41 seconds at 24 frames a
  second"), `docs/TESTS.md`'s row for it (line 78, whose "Not over smoke" sentence must say the new sampling), and
  `docs/reports/HK-22.md`.
- `web/effects/peripheral-information-misinterpretation.js` only as step 2 allows.
- No other test file, no new test file (a new file reshuffles the shards), no workflow change, no timeout raised.
- Branch `hk-22`, from the session branch's head given in the builder's prompt.
