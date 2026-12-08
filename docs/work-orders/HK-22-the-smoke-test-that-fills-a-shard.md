# HK-22: the "not over smoke" test, which takes 26 of a shard's 35 minutes

> **Status 2026-12-08:** written by the main session from FX-68's report and CI run 48097456921.
> **2026-12-08:** for a builder on the page's tests. One round. A small report file: `docs/reports/HK-22.md`.

## Why

`web/tests/moved-and-misread.test.mjs` has a test from FX-67's second round, "not over smoke: over an even wall the draft
draws no misreading for 41 seconds; over a dark box it draws one on the box" (line 251). In CI run 48097456921 (`fx-68`'s
c075f47) it took 1,559.6 seconds in `browser (1)`. That job took 32.5 minutes of its 35. The next slowest tests in that
shard took 730 and 420 seconds (the rating page's two-set sittings), and they run beside it.

The FX-68 builder found that adding one test file moves every later file to the next shard (`node --test-shard` deals
files out by their place in a sorted list), and that this test can then push a shard past its 35 minutes. It kept its
own checks in an existing file to avoid that. The next order that adds a test file may not be so careful.

What the test costs, from its code (the main session's reading, not measured):

- It draws every frame of 41 seconds at 24 frames a second, 984 frames a run, through three effects
  (`brightness-alteration`, `dark-edge`, `peripheral-information-misinterpretation`).
- At 360 lines it makes 4 runs, at 720 lines 2 runs, each over an even wall and over a dark box: 12 runs, 11,808 frames.
- A frame at 720 lines has four times the pixels, so the 720-line runs are about two thirds of the cost.
- The misreading effect decides where to draw only on the first frame of a misreading
  (`web/effects/peripheral-information-misinterpretation.js`, `apply`, the branch `current === null || current.number !==
  number`). Its schedule is a pure function of the seconds (`schedule.event`). At `every` near 9 seconds a 41-second run
  holds about 5 such decisions. Every other frame is drawing the test does not read.
- `see(info)` forgets the misreading drawn before (`before`, which places the next one near it) unless a frame follows the
  last by one index and at most `MAX_GAP` seconds (0.25, `web/lib/follow.js:51`).

## What to do

1. Time the test alone on this machine (`node --test --test-name-pattern="not over smoke"
   web/tests/moved-and-misread.test.mjs`), and each of its 12 runs, so the report says where the time goes.
2. Make the test cost far less while it still proves the same things:
   - over an even wall, at 360 and 720 lines, for each run it makes now, no misreading is drawn in 41 seconds;
   - over a dark box, each run draws at least one, and every one has its middle on the box;
   - the runs see the same decisions they see now: the same misreadings by number, each decided from the frame the page
     would give it at that second, with `before` kept as play keeps it.

   Ways that may do it, for the builder to measure and choose:
   - draw fewer frames a second, as far as `MAX_GAP` allows (4 or 5 a second), if the decisions come out the same;
   - draw only the frames round each decision, if `dark-edge`'s smoke at a second does not depend on the frames before it
     (read `web/effects/dark-edge.js` first) and `before` can be kept;
   - anything else that keeps the three claims above.

   A change to an effect's code is allowed only to let a test read a decision, and it must not move a pixel the page
   draws: the effect's other tests pass unchanged.
3. Show the test still catches what it was written for. Break the `sharp` check (for example, let `windowOf` ignore
   `steps`) with the test as it is now and as it is after, and report that both fail. Then restore it.

## Checks

1. The test's time alone here, before and after, three runs after.
2. The decisions before and after for every run: the misreadings' numbers, kinds and middles printed by the test's own
   `console.log` lines. They are the same, or the report says which differ and why that does not weaken the claims.
3. The break in step 3 fails the test before and after.
4. `node --test web/tests/moved-and-misread.test.mjs` passes whole, here.
5. The quick Python tests (`CLAUDE.md`, "Checks").
6. CI on the pushed commit: the run's conclusion and head SHA in the report, and this test's `duration_ms` in its shard.
   Aim: under 3 minutes on CI's runner (this machine has been about twice as fast as CI's runner, `docs/reports/HK-20.md`).

## Bounds

- `web/tests/moved-and-misread.test.mjs`, `docs/TESTS.md`'s row for it, `docs/reports/HK-22.md`.
- `web/effects/peripheral-information-misinterpretation.js` and `web/effects/dark-edge.js` only as step 2 allows.
- No other test file, no new test file (a new file reshuffles the shards), no workflow change, no timeout raised.
- Branch `hk-22`, from the session branch's head given in the builder's prompt.
