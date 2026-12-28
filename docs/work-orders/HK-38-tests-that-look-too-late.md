# HK-38: tests that look too late

> **Status 2026-12-28:** written, not read by a second reader and not sent.

**Branch:** `hk-38`. **Changes:** `web/tests/` only, and `docs/page/tests.md` where a rule is missing. Nothing the page loads changes.

## Why

Two whole runs in a row failed in a test that looked from outside the page for something the page takes away by itself (HK-37). On a slow machine the look comes too
late, and then waits for good. A search of all 194 test files found 24 more places. Most have two or three seconds, so they fail less often. Each length below is
read from the code. None has been run.

## What

For each place: do what comes next inside the page, in the step that finds the state, or note the state there as it comes (`docs/page/tests.md`). What the test proves stays the same.
A wait is not made longer in place of this. The test names are the first words of each.

| File | Test | Looked for | A late look by about | The mend proposed |
|---|---|---|---|---|
| `live-sound.test.mjs` | in a browser: the first sound is timed by the audio clock: with the page's own | The first sound has not come yet when the page is held busy | 2 s | Begin the hold in the page, in the step that first sees `steps.resumed` |
| `internal-hallucination.test.mjs` | two presses of the page's own button in a row are another place or another | The first place behind the lids at the first press | 2.6 s | Take the copy of the record in the page at the first draw of the new spell |
| `camera-record.test.mjs` | the seconds beside the button are those that have passed, and while the camera | The camera's warm-up | 3 s | Press Record and read the note in the step of the first `counting`, as `lost-graphics.test.mjs` does |
| `camera-record-ends.test.mjs` | a second press within the first second keeps nothing, and the camera goes on | The camera's warm-up | 3 s | The same, with both presses in that step |
| `hear-room.test.mjs` | ticked, the room is heard live and the picture follows it, nothing is played, | A short history after the box is ticked again | 3 s | Judge that the count began again, and not how small it is |
| `come-up.test.mjs` | the course runs over three loops of the test video: late in loop 1 it is on the | The first seconds of a course that starts again, and then a pause | 3 s | Pause in the step that sees the loop and the second |
| `camera.test.mjs` | at 390 by 844 the buttons on the picture are icons of 40 pixels, cover under 8 | The buttons on the picture fully on show after a touch | 2.9 s | Touch and look in one step, and keep the highest opacity seen |
| `camera-record.test.mjs` | at 390 wide in the full view ... and at 320 wide in the full view ... (the two | The full view's controls take presses after a tap | 2.7 s | Press Record in the step in which `data-live` becomes `true` |
| `fill-screen.test.mjs` | a substance pressed in it is chosen; with the controls gone a press where one | The full view's controls are awake | 2.7 s | Note `data-live` and the highest opacity in the page; repeat wake and tap until the press was taken |
| `fill-screen.test.mjs` | a drag and a long press, which end in no click, bring the controls back too | The controls are back after a finger is lifted | 3.2 s | Note `data-live` from before the finger is put down |
| `fill-screen.test.mjs` | the controls stay while a finger rests on a slider for longer than they would, | The controls are still awake as the finger is put down | 2.7 s | Put the finger down in the step that sees the controls awake |
| `fill-screen.test.mjs` | a visitor who had pinched in on the page can pinch out in the view, sees its | The controls are still awake as the button is tapped | 2.7 s | Repeat wake and tap until the press was taken |
| `comfort.test.mjs` | the full-screen button fills the screen with the picture and its bar comes up | Both bars on show after the pointer moved | 2.8 s | Read both opacities in the look that sees them, begun before the pointer moves |
| `lost-graphics.test.mjs` | lost and never given back: "Start again" shows after three seconds, stays where | No "Start again" button yet | 1.7 s | Note in the page when the button is shown, and assert the time between |
| `camera-record.test.mjs` | ten seconds of the camera open by themselves and play... (the first test of the | The camera is being recorded | 10 s | Read everything in the look that sees the fifth plain draw |
| `press-lids.test.mjs` | ketamine / deliriants pressed on a chosen video of 30 seconds that was never | The last second of the course at 4 times the speed | 2.5 s | Give back the frames from the look that finds the last second, cut where the course goes round |
| `new-picture.test.mjs` | a photo put in while a video is being saved ends the save: its box goes and no | The save is at one of its first frames | 3 s | Put the second photo in at the first "Saving: frame" |
| `save-hidden.test.mjs` | HK-16: a save started with the button and hidden for 2 seconds... (L247); and | The save still runs as the page is hidden | 2.5 s | Hide the page in the step that sees the third frame |
| `tracers-video.test.mjs` | playing on from the end starts the video again from 0, which is a jump | A pause before the clip goes round again | 2 s | Pause in the look that finds the loop |
| `video.test.mjs` | one Session serves a video while the video, its size and the profile stay the | A pause before the clip goes round | 2 s | Pause in the look that finds the fifth frame |
| `video-loop.test.mjs` | a chosen 8-second clip loops with no press: its course over 4 loops goes 0, 1, | The last 1.9 seconds of a loop | 2.5 s | Look in the list of course times that the page keeps |
| `still-clip.test.mjs` | the sharper picture is softened as the flash guard left it: with the effects | A pause while `d` is 0 | 2.5 s | Pause in the look that finds `d` at 0 |
| `rate-picks.test.mjs` | graphics lost in the middle of a clip: it has not ended, it begins again once | The note that the graphics were taken back | 4 s | Keep the note's words in the page, and hold the page's timer |
| `still-clip.test.mjs` | a photo that Auto made smaller as it played is drawn at 1280 within two seconds | The picture at 960 before Auto makes it smaller again | 4 s | Take the slowness away and pause in the look that finds 960 |

## Checks

- For each place: with a sleep of the length given put before the look, the test as it was fails, and the mended test passes. A place where the old test passes with
  the sleep is reported and left alone.
- For each place: the mended test still fails where the page is broken in the way the test is for. The report names the line broken.
- Each changed file passes whole, with `CHROMIUM_HEADLESS_SHELL=playwright`.
- The whole suite passes in CI on the branch's head.
