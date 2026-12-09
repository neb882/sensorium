# HK-27: the box for the page's sounds in headphones is ticked within its wait on a crowded runner

> **Status 2026-12-09:** written by the main session at 00:23, from the session branch's whole run on e4b9016 (run
> 48190643184, job "browser (1)", 147917342967); read by `sn-reader` and revised at 00:27 (the throttle added to the
> failing test, the likelier candidates, the steps already recorded, a check that can fail for a mend of the test). For a
> builder. Page and its tests. One round. With HK-26 it gates `main`: the session branch's whole run must pass before
> AU-23 and WB-57 go live. A short report: `docs/reports/HK-27.md`. Built (c5c12b9): the hold not reproduced, the test throttled and its tick printed; CI passed; merged into the session branch at 02:31 (e8106f8).

## Why

`web/tests/live-sound.test.mjs`, "the first sound is timed by the audio clock: with the page's own thread busy from the
start of the stream for 4.5 seconds..." (line 936), failed before its own hold began:

```
locator.check: Timeout 15000ms exceeded.
  - waiting for locator('#play-room')
    - locator resolved to <input id="play-room" type="checkbox" ...>
  - attempting click action
    ...
    - click action done
    - waiting for scheduled navigations to finish
    - navigations have finished
stack: live-sound.test.mjs:946:38
```

The click was made. Playwright 1.63's `check()` then reads the box's state in the page (`isChecked`, in its utility
world); a state that had not changed would throw "Clicking the checkbox did not change its state", not a timeout. So the
read did not come back in the rest of the 15 seconds: the page's own thread was held, or the reply was lost. Handlers that
untick the box (`devicechange`, `app.js` near line 2543; `showPlayRoom`, near line 533) are ruled out by the order's reader.

What runs on the page's thread at the tick, from the code (not measured):

- The `change` handler (`app.js` near line 2542), `startPlaying` (near line 551) and `Microphone.play`
  (`web/lib/camera.js` near line 363) up to `await this.started`, which is already resolved: cheap. `quiet()` is a few
  `postMessage` calls.
- After it, in `play`: `addModule`, then `new AudioWorkletNode` (synchronous, and it may wait on the audio thread),
  `new Worker` and `streamProfile` (synchronous), then the context's `resume`.
- The draw loop, while the camera draws the deliriant draft at intensity 1: each frame calls `countBlocks`, which reads
  the picture back through `readFloats` (`web/lib/render.js` near line 466, `web/lib/gpu.js` near line 180). On a software
  graphics device that read waits for the whole draw: `draw-size.test.mjs` (lines 18 to 25) calls one draw at 1280 by
  720 "one long task of several seconds", and records that beside two heavy files such a draw held Playwright's wait for
  `#transport` past its 15 seconds (run 48080895676). That is the likeliest cause here; HK-20 answered it there by
  running those tests in a job of their own.
- `sendReadings` and `readVoices` come after `resumed`, and are unlikely to hold the read.

The test before it in the same file, on the same runner, passed, but its second and fourth ticks took 8.136 and 10.069
seconds from the tick to the first sound, against 2.128 and 2.058 from the context's start (`resumed`). Those are seconds
of the audio clock across steps that include the worker's load, not necessarily time the page's thread was held. They
come after an untick (`quiet()` ends the worker), where the failing tick is a fresh page's first, so the cause may differ.
`playing.steps` (`camera.js` near lines 372, 377, 383 and 417 to 419) already records `heard`, `module`, `worker made`,
`ready`, `listener told` and `resumed`, by the page's clock and by the audio clock.

The test is not re-run. A flake is mended, and this is the fourth order on this file's timings (HK-18, HK-21, HK-25).

## What to build

1. **Find what holds the page's thread after the tick.**
   - The busy-thread test (line 936) does not call `throttle(page)`; only the four-tick test does (line 838). Add
     `await throttle(page)` after its `openAndWait`, as there. It does nothing unless `SENSORIUM_CPU_THROTTLE` is set.
   - Install an observer through `openAndWait`'s `{ init }` (as `spyOnConnections` is) before the tick: a
     `PerformanceObserver` for `long-animation-frame` (it names the scripts) and for `longtask`. The order's reader saw
     both work in a local Chromium for the page's timers and frames; CI's Chromium is 153 and was not checked. A busy
     loop inside `page.evaluate` is not recorded.
   - Try, in order, until the `check` times out or the throttle reaches 30: `SENSORIUM_CPU_THROTTLE` at 4, 8, 15 and 30
     on the file alone; then the shard as CI runs it, `SENSORIUM_AUTO_TESTS=apart node --test --test-shard=1/3
     "web/tests/*.test.mjs"` (`.github/workflows/test.yml` near line 238; node runs the shard's files side by side),
     at the lowest throttle that slowed the start.
   - Give a table: the setting, the longest task and what it ran, the sum of long tasks from the tick to `resumed`,
     `playing.steps` (both clocks), and whether the `check` came back.
2. **If one task of the start holds the thread for seconds, mend the page.** A visitor on a slow phone who ticks the box
   would see the page freeze, and that is a fault of the page. The mend splits or defers the work, or moves it off the
   page's thread, and keeps everything the sound does: the first sound by the audio clock, the stops within 0.1 seconds,
   the readings sent once a stream (HK-18). If the long task is the draw loop's read-back (`countBlocks`), do not change
   the draw loop in this order: it is every visitor's picture and the flash count. Report its figures and stop.
3. **If no single task is long** (the thread is busy with many draws, and the read waits its turn), mend the test: tick
   the box by `click()` and then `waitForFunction(() => document.getElementById('play-room').checked, ...)`, or a
   `check({ timeout })` for that call, with a wait set from step 1's figures, and the figure and the run in a comment as
   the file's other waits are. A wait so written is held by a held thread too, so the figure sets it. Do not raise
   Playwright's timeout for the whole file. Mend `playRoom`'s tick (line 807) and `hearRoom`'s (line 784) the same way,
   or say why not. Where the held task is a draw, the test may instead draw less, since it is about the sound and not the
   picture: the page's draw size (`#draw-size`, WB-51) at its smallest, for example. Say which, with step 1's figures
   for it.
4. **A check that fails without the mend.**
   - A mend of the page: a page-side measure under the setting that reproduced the hold, held to a bound. The bound: the
     longest task from the tick to `resumed` is at most 1 second, or, where a single draw at that setting is longer, at
     most the longest draw measured in the same run.
   - A mend of the test: the test as it was fails under the setting that reproduced the hold, and the mended test passes
     under it. Run each at least three times and give the counts.
5. **Nothing else.** `FIRST_AFTER_RESUMED` stays 2.5. The four-tick test's checks stay. The throttle stays in the
   busy-thread test. Run and give the result of `live-sound.test.mjs` at no throttle and at the setting that reproduced
   the hold, `camera.test.mjs`, `sound-page.test.mjs` and the quick Python tests.
6. **Break:** the mend taken out; step 4's check fails. Say what it read.

## Bounds

`web/app.js` and `web/lib/camera.js` as little as the mend needs, files under `web/lib/sound/` only if step 1 finds the
hold there, `web/tests/live-sound.test.mjs`, the rows of `docs/TESTS.md` for the touched test files, and the report.
The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run the touched test files and the quick
Python tests before each commit, push to `hk-27`, and read the CI run on your head. If step 1 cannot reproduce the hold with
the settings above, stop and report what was tried; do not mend the test blind.
