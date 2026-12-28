# The page: the tests

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Tests

```sh
npm ci            # once: installs the browser test tool (Playwright) at the version on record
npx playwright install chromium   # once: the browser it drives
npm test          # about a minute and a quarter (it was about two and a half before WB-07); needs `uv` on PATH and the project's Python set up (`uv sync --locked`)
```

In a cloud container, run them as `CHROMIUM_HEADLESS_SHELL=playwright npm test`, or `CHROMIUM_HEADLESS_SHELL=playwright node --test
web/tests/NAME.test.mjs`. The container starts a newer build of Chromium in place of the one Playwright names, and this setting
starts the one CI has. [On 2026-12-24 a change passed its tests in a container on Chromium 158 and failed more than a dozen in CI on
153: files read piece by piece, though they came whole, were told as failed requests by 153 alone (CI run 51650394703, FX-93).]

Write each wait for a slow machine. The page draws in the same thread that answers the test, so it answers nothing while one picture is
drawn, and in software on CI one drawing of a heavy draft has taken 15 seconds.

- A step waits up to `ONE_STEP` (`tests/support.mjs`): one long drawing, one more, and a margin. Give a wait a limit of its own
  where the test judges a time, and where the page would end the thing by itself later: it gives up on a chosen file or a camera after
  20 seconds and on a played save after 15. A longer wait passes on a page that stands still until then. [The first form of this rule
  did: with a step's 60 seconds, a save made to stand still for 20 passed the test that waits for its words.]
  That is so where the test waits for the end itself. A wait for what the page's giving up never brings, such as the camera being on
  or the chosen picture on show, may have a step's limit: a page that gave up fails it all the same.
- A step's limit does not notice a page that is ten seconds late for no reason. Where a visitor would mind that, wait with `soon`
  (`tests/uitools.mjs`). It counts the page's own time in turns of a timer, no turn for more than 50 ms, so that drawing and a slow machine
  are not held against the page. It passes on a sixth of a core, and fails on a timer of 11 seconds put into the page.
- A test of what the page does about slow drawing gives the page a clock of its own (`ownClock` in `tests/still-clip.test.mjs`): a
  frame a turn, and what the test says a drawing took. By the machine's clock the page finds a slow runner slow, and is right.
- Judge sound by the sound's own time. `tests/hear-room.test.mjs` takes each block the sound thread sends, late or not. A look every
  20 ms of the page's clock finds few of them while the page draws, and a count of the looks then judges the machine.
- Where a test judges a number of draws, sleep for what has to pass and then wait for the number. A sleep alone gives a slow machine
  too few of them, and a check of every one of none passes.
- A test that reads a clip's own frames makes the clip with `exactClip` (`tests/videotools.mjs`), frame by frame at exact times.
  `makeClip` records at real time, and on a busy machine the recorder can leave a hole in the file that no wait and no second try
  fills. [CI's run 51936092913: no frame between 0 and 0.361 seconds.] `makeClip` is for a test that only needs a video to play.
- CI's `ffmpeg` is newer than a cloud container's (8.0 and 6.1 on 2026-12-26). It drops the colour tags of `-colorspace` and its like: tag the
  pictures (`TAG_709` in `save-decoded.test.mjs`). A test that needs something of its own clip asks first whether the clip has it.
- A wait whose failure is caught and passed over costs its whole limit in every run. Wait for what does come.
- Take the count of draws just before the action whose draw you want, and wait with `drawnAfter`. A count taken earlier may be passed
  already, and the test then reads the picture before. Before the first draw there is no count: read it as 0, as `draws` does.
- What is on show for a moment only is looked for from inside the page (`changes` in `tests/still-clip.test.mjs`). A look from outside can come
  after it on a slow machine, and then waits for good. [CI's run 52183309188: a picture that stood for half a second.]
- What the page ends by itself, after three seconds as after half of one, is watched for from inside the page, by a watch set up before the action that
  starts it or in the same `page.evaluate`, and the step that finds it does what comes next or notes what is judged. Where a finger must come
  from outside, the page's own timer is held until it is down (`holdStay` in `tests/fill-screen.test.mjs`).
- Wait for the thing that is judged, not for a length of time. After a pause use `pauseDrawn`, since the redraw of a pause can come
  after any sleep.
- Press with `pressControl` or `useOwn` while a heavy draft plays, and read all that you judge in one `page.evaluate`. Playwright's own
  click asks the page several times, and each answer waits for a drawing. So does choosing a file: where the test does not need the play,
  pause it first, as `holdStill` in `tests/flash-notice.test.mjs` does.
- Show the fault before mending it. Two delays do: an init script that calls every `requestAnimationFrame` callback half a second
  late while nothing plays, and a share of one core for the whole test, from 60 down to 16 percent. A third, `LATE_DRAFTS=2500` before the
  command, brings each draft's file 2.5 seconds late, as a slow line does.
- The whole of a test, node, the browser and the Python helper together, on a sixth of a core, as root in a cloud container. Several
  can run at once, each in a group of its own:

  ```sh
  mkdir /sys/fs/cgroup/cpu/slow
  echo 16667 > /sys/fs/cgroup/cpu/slow/cpu.cfs_quota_us   # of 100000
  ( echo $BASHPID > /sys/fs/cgroup/cpu/slow/cgroup.procs; CHROMIUM_HEADLESS_SHELL=playwright node --test --test-name-pattern='...' web/tests/NAME.test.mjs )
  ```

- After a load wait for the opening video with `openingVideo`, and after a press on a scene's button with `sceneShown` (`tests/pagetools.mjs`). The scene's
  note is in the page from the first paint, so that a wait for it alone waits for nothing.

The tests serve this folder on a free port and open it in Chromium with software WebGL 2. They make their
reference pictures at test time by running the Python code (`uv run sensorium synth` and `render`), and commit
none of them. Each test file starts Python once, not once for every picture (WB-07): `uv(...)` in `tests/support.mjs`
sends `sensorium ...` commands and the scripts in `tests/` (`png_to_raw.py`, `values.py` and the rest) to one
process, `tests/pyhelper.py`, which stays up until the file's tests end. It calls `sensorium.cli.main(argv)`, the
entry point `uv run sensorium` ends in, and each script's `run(argv)`, and it ends when its input closes, so a test
run that crashes leaves nothing behind. A worker thread (`tests/pyclient.mjs`) holds the process, so the tests keep
calling `uv(...)` and getting the answer back at once. A failure reads as it did when each call was a process of its
own (`uv run <args> failed with status <n>: <stderr>`). Commands the helper does not take (`uv run python -c ...`, in
`drifting.test.mjs`, `noise.test.mjs` and `floattools.mjs`) are still a `uv run` each. A script that is not a test and calls the same `uv(...)`
uses the helper too, and it ends with the script. `pyhelper.test.mjs` holds the helper to the command line: the
same bytes from both, the same answer to the same request twice, and no class left patched by a script. They make their test videos at test time too, by recording a small drawn canvas with the browser's
own recorder as WebM (`tests/videotools.mjs`): no `ffmpeg`, and no clip is committed. The tests of
saving run `ffmpeg`, to decode a file the page saved ([saving.md](saving.md), "Saving a video"). `mp4.test.mjs` holds the page's MP4 writer to it in
node, and `save-share.test.mjs` the MP4 a save makes, a photo's video and the share buttons (WB-72), and
`save-fails.test.mjs` a save whose encoder fails or does not answer. `savetools.mjs` gives the page the AAC
encoder and the share sheet the test browser has not, and its `saveAndWait` asks for a WebM unless told otherwise. A video's frames come through
the browser's own colour handling, so they are compared with the page's own render of the same frame, read by a
second `<video>`, and not with the Python render. `phone.test.mjs` holds the layout, size and contrast checks,
and `video.test.mjs` the video ones. `draw-size.test.mjs` holds the cap on the drawn size, "Save picture" with no read-back and
the timing line; its 1920 by 1080 clip is made in the browser with WebCodecs at an exact rate (`tests/playtools.mjs`).

Tracers has four test files of its own, all against the Python render of the same frames
(`uv run sensorium render <folder of frames> --fps ...`): `tracers.test.mjs` (the disc, the inverted disc and a pan of
the scene through `tests/profiles/tracers.json` and `tests/profiles/ketamine.json`, every frame on its own, and still
pictures), `tracers-memory.test.mjs` (an effect that is off still sees the frames, redraws, time that does not rise, an
instance's own memory), `tracers-api.test.mjs` (`clip` and `observe`) and `tracers-video.test.mjs` (the page's video: trails,
redraws, and jumps). The clips are made at test time by `web/tests/clips.py` and `sensorium synth disc`. Tests that need
an effect the page has no module for make one up and serve it through `page.route` (`tests/extratools.mjs`).

The flash counter has three test files. `flash-counter.test.mjs` feeds the counter, one frame at a time, series of block luminance
made at test time by `web/tests/flash_series.py` (a flat field stepping 1, 2, 4 and 6 times a second, one block alone, slow
ramps, levels above 0.8, a fall to exactly 0.8 and to just under it, uneven times with gaps, what the effects add, a run that
starts again, and the windows of FL-05: one block, 8 and 9 blocks inside a window, 9 spread so that no window holds them, 9 that
only the bottom right window holds, and 8 with a slower 9th) and holds its swings to `sensorium.flash.swings`, with their direction, its
figures to `flash.count` of the frames so far, and each second's window count to every window's blocks sorted. `flash-blocks.test.mjs` holds the page's grids to `block_luminance` of the picture and of the bytes the
page returned (1e-4), and of the Python render (0.005), on six pictures. `flash-clip.test.mjs` runs the counter on frames
from `clip(profile, { blocks: true })`: a clip that flashes by itself adds nothing, a flat grey swung by a wave adds swings
that the Python's count of its own render agrees with, a time that goes back starts again, and a redraw is counted. These clips
flash by design. They are counted and never shown.

`still-clip.test.mjs` holds a picture the visitor chooses, which plays as a clip of one frame (WB-66), is drawn sharp once it is paused, and says when it is being saved (WB-70). Another test that chooses a
picture and compares it asks for reduced motion first, so that the photo waits at second 0, and reads the canvas (`shownPicture` in
`tests/videotools.mjs`), since `lastRender()` does not see a clip's frames. `loadTestVideo` in `tests/uitools.mjs` waits for a draw of
the scene itself.

The test video has three test files, `places.test.mjs` holds the two scenes beside it (WB-60), and `opening.test.mjs` which one a visit opens on (WB-62). `test-clip.test.mjs` holds `photo.png` to `docs/images/source.png` resized as [web/README.md](../../web/README.md), "Files", says (the
same pixels as `tests/photo_resize.py` writes now, no colour chunk, and the same bytes read by the page), nine frames of `testFrame` to `tests/testclip.py`'s to the byte, a frame
to the same bytes however it is reached, frames 0 to 48 through `tests/profiles/ketamine.json` at 0.5 and 1 and three frames
through `tests/profiles/waves.json` to the Python render, and the clip's own flashing (`tests/testclip_flash.py`) to the
page's counter. Through ketamine one allowance is made, for tracers' kept test on a near tie: where the two sides of the
test (the faded trail's squared distance from the ground, and the frame's) lie within 1e-5 of each other, the page's 32-bit
floats can decide the other way from the Python's 64-bit floats, and the pixel's trail then differs while it lasts.
`tests/tracer_ties.py` runs the real Python render and lists those pixels frame by frame. A pixel counts as a tie only
where the larger side is above 0, which the lane confirmed: where both sides are 0, the trail, the frame and the ground are
one colour, so keeping the trail or not gives the same picture (without this, 19,441 still pixels of the 48 decided frames
at 0.5 would count). A pixel over the bound passes only
where it was such a tie in that frame or the 33 before it, by at most 8 levels, at most 2 such pixels a frame in at most 4
frames, and every other pixel keeps the bound. At 0.5 one pixel each of frames 35 and 41 uses it (4 levels; `docs/reports/WB-15.md`). `test-clip-page.test.mjs` drives the button: the waves profile through the page's own sliders against the Python,
whole frames at rising seconds, redraws, trails, the loop, the guard, loading and the words. `test-clip-phone.test.mjs` holds
the layout at three phone sizes. The frames show only the photograph and the disc; the made-up flashing effect the guard's
test plays through it is only counted.

The sound has five test files (WB-28, AU-12, AU-25; two are for the recorded voices, below). `sound.test.mjs` runs in node with no browser: the modules of `lib/sound/` against the
Python (`tests/sound_values.py`, on the test sounds of `sensorium/sound/synth.py`), the guard's caps and both of its steps, a
profile's `sound` list over three sounds at three intensities and under a rise, the voices with the Python's seed, the
voices the same for the same seed and other for another, a slider set by hand, the crossfade against the guard of the whole,
and the time for 60 seconds of stereo sound. `sound-page.test.mjs` plays a clip with stereo Opus sound
made in the test (`tests/soundtools.mjs`) through a profile with the `sound` list of the ketamine-7 draft: the track the page
made against the Python, the tick box and its line, the track in step with the video within 50 milliseconds after play, a
move and a change, the voices' track against the modules in node with the page's seed, what is left alone, the saved file's sound within the caps of the input (measured by the Python on the
sound the browser decodes, and by `uv run sensorium loudness` where `ffmpeg` is on PATH), the phone sizes, and the time
for a 60-second clip with and without the voices. It also plays the hillside, and the test video, whose sounds are those of
`lib/sound/scenes.js`, the test video's changed by a profile in step with the clip across its loop, and moves the track to a second
`<video>` element (`soundFollow`). `sound-scenes.test.mjs` (node, AU-25) holds the sound of each of the page's own scenes: its level and
loudest moment, the hillside's calls, the loop, and intensity 0. `sound.test.mjs` holds the old quiet room (`lib/sound/room.js`) to -40 dB, its knocks, the same samples twice, and three
drafts' sound lists over it under its caps. `sound-recorded.test.mjs` (node) holds the recorded voices to the Python's
`render_sound` (the readings as the Python reads them), that every phrase is left out when there are none (never made in code in its place, the owner's word of 2026-12-04), that a profile naming `recorded` is refused (AU-18), the sliders, when
the readings are asked for, and `wholeSteps`. `sound-recorded-page.test.mjs` decodes the four readings in the test browser and
compares them to the Python's sample by sample, checks that the page asks for them once and only when a profile or a slider can
play a voice, holds its track to the sound code in node with the page's seed, and aborts the requests to see the words and
that no voice is then heard, and checks that a save reads the readings for itself (until 2026-12-04 a saved video was
given none, and its voices were made in code). `come-up.test.mjs` (WB-30) holds the list "Come up", the frames drawn with a come-up and a saved file's frames to the Python's render with a rise.

The flash guard has three test files, and the made-up effect and the clips they use flash by design: they are only counted, or
watched by the test through one pixel of the canvas, and never shown to a person. `guard.test.mjs` holds the guard's rules with no
graphics, on flat grids of luminance: the lane's model of the damper (acts at 0.5, 3.9 and 7.13 seconds for a source of 4 flashes a
second), the straight fall and climb, the calm that must hold a whole second, an act in the middle of a climb, the three acts in a
minute of the guard's own clock (which a jump does not move), the stay and the button, the step held to half a second and 0 after a
jump, a redraw that is counted and moves nothing, the input that flashes by itself, and the line of FL-05 (9 blocks inside one
window at 2 a second act; 8, 9 spread, one block at 5 a second and 9 at 1 a second do not; a video that flashes by itself at 2.5 a
second over a whole window, drawn a frame late, 3 blocks to the side or both, does not act, and the same video with the effect at 4
a second does; an effect at 2 a second over a still input acts). `guard-clip.test.mjs` runs the guard on
`clip(profile, { guard: true })` and counts the frames it drew with `sensorium.flash.count` (`web/tests/guardcount.py`): the made-up
source at 4 flashes a second is 4 without the guard and under 3 with it, at 2 a second the guard acts and the clip stays under 3, at
8 it is measured and not asserted; what is drawn is the formula of the blend to within a level; a profile that does not flash gives
the same bytes with the guard on and off; a video that flashes by itself is named and not acted on; a visitor who scrubs the position slider (the video moved every 6 drawn frames, forward and back, at 4 and 8 a second) cannot get round it; an effect that flashes in a fifth of the frame is softened; the blend is the formula on every byte of a moving gradient at four sizes, and fails with the input read upside down; the blend pass is counted (none while `d` is 1, one for each frame below it); and a time that is no time is refused before the guard's clock sees it. `guard-page.test.mjs` plays a
recorded video through the made-up effect in the page (`web/tests/guardtools.mjs`, with a record of each draw's `d`, middle pixel and
words): a single effect and a slider moved by hand are softened, it stays down and a jump back does not clear it, the button lets
`d` climb, loading each kind of thing starts it afresh, a paused video holds `d` through twenty redraws, the page's video comes back
to `d` 1 after a clip that flashes only in its first 2 seconds, and on a phone the words are in the screen with the picture. A
wait that times out prints the trace's last ten draws and each played video's `currentTime`, `paused` and `readyState` first.

People who are not there (FX-90) have `people.test.mjs`: with `people` at 0 the module is the one before (`tests/apparitions-before.mjs`) byte
for byte, and the other kinds come and go at the same times at any `people`, though they may stand elsewhere, clear of a person; then the schedule, the outlines, the place, the coming and
going, the lower end and those who walk across, on pictures the test draws with the module's own instance. Since FX-93 these are the
drawn figures that stand in until a person's picture has come, so that file lets none come; the pictures have `ordinary-people.test.mjs`.
