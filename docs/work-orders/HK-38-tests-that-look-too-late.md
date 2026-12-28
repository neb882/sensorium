# HK-38: tests that look too late

> **Status 2026-12-28:** built, reviewed once, mended after the review, and merged into the session branch. See `docs/reports/HK-38.md`.

**Branch:** `hk-38`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each file.
**May change:** the test files named below, `web/tests/recordtools.mjs` and `docs/page/tests.md`. Not the page, the Python, the workflows or other tests.

## Why

Two whole runs in a row failed in a test that looked from outside the page for something the page takes away by itself (HK-37). On a slow machine the look comes too
late, and then waits for good. A search of the browser tests found these places too. Most have two or three seconds, so they fail less often. The lengths are
read from the code. None has been run.

## What

**The rule.** Set the watch up in the page before the action that starts the state, or make that action and the watch one `page.evaluate`. A watch sent after the action is as late as the
look it replaces. In the step that finds the state, do what comes next, or note what is judged. Models: `whileWarming` in `camera.test.mjs`, the observer in
`lost-graphics.test.mjs` ("Record"), `changes` in `still-clip.test.mjs`, the pause and the jump in `guard-page.test.mjs`. What each test proves stays the same. No wait is made longer in
place of this, and nothing is tried again until it passes.

A finger is a real touch sent from Node, and no step in the page can put it down. There the page's own timer of 2.5 seconds (`FULL_STAY` in `web/app.js`) is held from the wake to the
touch, and then let go. `recordtools.mjs` wraps that timer already, and `phoneTest` takes an `init`.

| File | Test, by its first words | The state, and how long it lasts | What to do |
|---|---|---|---|
| `live-sound` | "in a browser: the first sound is timed by the audio clock" | no sound yet, 1.7 s after `steps.resumed` | before the box is ticked start a `page.evaluate` that waits for `steps.resumed` and then holds the thread. Its loop is then no longer hidden from the long tasks: keep the printed figures right (HK-27) |
| `internal-hallucination` | "two presses of the page's own button in a row" | the first place behind the lids, 2.2 s | press and copy the record at the first draw of the new spell, in one step |
| `camera-record` | "the seconds beside the button are those that have passed" | the camera's warm-up, 3 s | a watch on `data-warm` from before the camera starts. It presses Record and reads the note |
| `camera-record-ends` | "a second press within the first second keeps nothing" | the same | the same, with both presses |
| `hear-room` | "ticked, the room is heard live and the picture follows it" | a history under 300 samples, 3 s | read `heard.samples` before the box is unticked. After it is ticked again the count is smaller |
| `come-up` | "the course runs over three loops of the test video" | the first 3 s of a course that starts again | `playToLap` pauses in the step that sees the loop and the second, in a watch from before Play |
| `camera` | "at 390 by 844 the buttons on the picture are icons" | the buttons fully on show, 2.5 s after a touch | touch and look in one step, and keep the highest opacity seen |
| `camera-record` | "at 390 wide in the full view", "at 320 wide in the full view" | the controls take presses, 2.5 s | the timer held, or a watch on `data-live` from before the tap |
| `fill-screen` | "a substance pressed in it is chosen" | the controls awake, 2.5 s. It is looked for in `live`, `wake`, `wakeAndTap` and at the opacity of 1 | the timer held from the wake to the tap |
| `fill-screen` | "a drag and a long press, which end in no click" | the controls back, 2.9 s after the lift | a watch on `data-live` from before the finger is put down |
| `fill-screen` | "the controls stay while a finger rests on a slider", and the three tests that use `drag` | the controls awake as the finger comes, 2.5 s | the timer held until the finger is down |
| `fill-screen` | "a visitor who had pinched in on the page can pinch out" | the same | the same, in `wakeAndTap` |
| `comfort` | "the full-screen button fills the screen with the picture" | both bars on show, 2.5 s after the pointer moves | the look begins before the pointer moves, and reads both |
| `camera-record` | "ten seconds of the camera open by themselves and play" | the recording, 10 s | read in one step, the key E sent as an event in it. The least likely of these |
| `press-lids` | "ketamine", "deliriants": "pressed on a chosen video of 30 seconds" | the last second of the course, 0.25 s at 4 times the speed, and the frames read after it | give back the frames from the look that finds it, cut where the course goes round |
| `save-hidden` | "a save started with the button and hidden for 2 seconds", and the two stops of a save that waits | the save still runs, 2 s | in `savingFrames` a watch from before the press on Save video. It hides the page at the third frame |
| `tracers-video` | "playing on from the end starts the video again from 0" | the rest of the loop, 1.9 s | pause in the look that finds the loop |
| `video` | "one Session serves a video while the video, its size and the profile stay the same" | the rest of the clip, 1.8 s | a watch from before Play pauses at the fifth frame |
| `video-loop` | "a chosen 8-second clip loops with no press" | the last 1.9 s of a loop, and `lap === 3` near its start | look in `window.__course` (`traceCourse`) from the move on |
| `rate-picks` | "graphics lost in the middle of a clip" | the note, 3 s | keep the note's words from before the clip begins, and hold the page's 3 seconds |
| `still-clip` | "a photo that Auto made smaller as it played" | the picture at 960, 3.2 s | a watch from before the photo is chosen takes the slowness away and pauses |

Looked at and left out: `lost-graphics` ("lost and never given back"), `new-picture` ("a photo put in while a video is being saved") and the pause at a `d` of 0 in `still-clip`. There the
state waits, or a slow machine makes it longer by as much.

## Done when

- **Each place, shown.** A sleep is put in Node right after the action that starts the state, longer than the state lasts. The old test fails and the mended test passes
  (`node --test --test-name-pattern="..." web/tests/NAME.test.mjs`). Where the old test passes, the place is reported and left alone.
- **Each place, broken.** The mended test still fails where the page is broken in the way the test is for. The report names the line.
- Each changed file passes whole: `CHROMIUM_HEADLESS_SHELL=playwright node --test web/tests/NAME.test.mjs`. The longest take about 400 seconds.
- The rule above stands in `docs/page/tests.md`, in two sentences at most.
- The whole suite passes in CI on the branch's head.
- `docs/reports/HK-38.md`: a table of the place, the sleep, the old test, the mended test and the line broken.
