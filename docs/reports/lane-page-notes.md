# Notes from the page lane for docs/PROGRESS.json

The page lane does not edit `docs/PROGRESS.json`. What should go into it is written here, newest last, and the
orchestrator folds it in when it merges `lane-page`.

## 2026-12-02

- **Orders written:** WB-04 (tracers in the page), WB-05 (drifting and magnification in the page), WB-06 (the
  page reads waves). WB-04 and WB-05 went to builders the same day, side by side: they share only
  `web/effects/index.js` and the table in `CLAUDE.md`. WB-06 waits for WB-04's merge, since both change
  `web/lib/api.js` and `web/app.js`.
- **For `in_flight`:** WB-04 on branch `wb-04-tracers-in-the-page`, report `docs/reports/WB-04.md`; WB-05 on
  branch `wb-05-drifting-and-magnification`, report `docs/reports/WB-05.md`. Both with a builder (sn-builder) in
  its own worktree in the page lane's container.
- **Checked before sending WB-04:** a float32 copy of `sensorium/effects/tracers.py`'s arithmetic stayed within
  1 level of the float64 one over 48-frame clips (the disc, the inverted disc, a pan of the scene) at 12, 24 and
  30 frames a second and four settings. So the page is held to the same 2-level bound as the other effects.
- **A choice made for the page, the Python has none:** a jump of the video's position slider starts every effect's
  memory again, and tracers also starts again when a frame's time goes back. The step of time between two frames
  is the time that really passed, not 1 / fps.
- **Found while writing WB-04:** `web/tests/profile.test.mjs` used tracers as its example of an effect the page
  lacks, and the list's marking of a profile with missing effects had only ketamine as a live example. The WB-04
  builder was told to serve a made-up effect and profile at test time instead, so the tests keep holding once
  every effect has a module.
- **Also written:** WB-07 (faster page tests, sent after WB-04 and WB-05 merge; it measures first and stops if
  starting Python is under a third of the suite's time) and WB-08, the plan for a live flash guard in the page,
  with five decisions for the orchestrator at its end. WB-08 is a plan only and waits for those answers.
- **For `next`:** the orchestrator to read `docs/work-orders/WB-08-live-flash-guard-plan.md` and answer its
  decisions.
- **WB-04's review (an agent on Opus, 2026-12-02) found a limit that needs a decision:** tracers' "kept" test is a
  hard threshold, so tiny changes in its input flip pixels between trail and frame. In the page, an effect placed
  after another reads a 16-bit texture, and tracers after visual haze differed from the Python by up to 21 levels
  on the pan clip. The Python itself moves by up to 37 levels when tracers' input is rounded to float16. The page
  holds its 2-level bound while tracers comes first, as in the ketamine profile, and the limit is written in
  `web/README.md`. Options for the orchestrator: (a) keep it so, and keep tracers first in every profile; (b)
  32-bit textures between effects in the page (more memory; some phones cannot draw into them,
  `docs/PROGRESS.json`, `deferred`); (c) soften tracers' threshold in the Python (moves its hashes). The lane
  recommends (a) for now and (c) as a Python order if the effect's sensitivity matters for its own sake: a render
  whose trails change by tens of levels under a rounding is fragile on any path.
- **Drifting with a smear is slow in software:** 1.8 to 3.9 seconds a frame at 1920 by 1080 (WB-05), since a stroke
  reads each pixel 97 to 255 times. A graphics card will be much faster, but it is worth measuring on the owner's
  card (a worker order) before a profile with a smear is expected to play as a video.
- **The orchestrator's answers to WB-08 are recorded in its file,** and the plan is two orders: WB-09 (the count in
  the page) and WB-10 (the damper). Both wait for FL-01 on `main`.
- **A difference between AU-02a's text and the orchestrator's later word:** AU-02a (step on documents, and its
  "Done when") says the page refuses a profile with a `sound` key. The orchestrator's message of 2026-12-02 says the
  page must read such a profile without failing and may ignore the key. WB-06 follows the later word: the page
  accepts a `sound` list and ignores it, and refuses only a `sound` that is not a list. `docs/PROFILES.md`'s line
  about the page will say so after WB-06. AU-02a's own text may need the same change.
- **`main` was merged into `lane-page` (c14f5a8).** It brought `stepped-copies`, which has no module in the page, so
  the page has twelve of the thirteen effects once WB-04 and WB-05 are merged.

## Ready for main

The page lane could not send its message to the orchestrating session on 2026-12-02 (that session needs a trusted
device, and the server would not vouch for this one), so it is written here.

- **8172489** (2026-12-02): `lane-page` holds WB-04, tracers in the page (ketamine can be chosen there), and `main`
  as of c75129a. CI success on both jobs, run 46797919922. No decision needed. A flaky test of WB-04's own failed
  once in CI on f3ad419 and is fixed in 8172489, with the proof in its commit message. WB-05 is in its second
  round after review, WB-06 is with a builder, WB-07 is read and mended, WB-09 and WB-10 wait for FL-01.

## After FL-01 (2026-12-02)

- WB-09 is rewritten against `sensorium/flash.py` as built: luminance per pixel in linear light before the block mean,
  the 18 by 32 grid, and `count`'s `times`. The page's counter looks back from the newest frame where `count` looks
  forward; the worst figures over a clip agree either way, and that is what the tests hold.
- FX-14 (symmetrical texture repetition) will need a page order after WB-05 and WB-06, as the orchestrator asked.
- **3c8548f** (2026-12-02): `lane-page` holds WB-05 (drifting and magnification in the page) and WB-06 (the page reads
  waves and accepts a profile's `sound` list), on top of WB-04, and `main` as of 61d50c1. CI success on both jobs,
  run 46801195072. The page has twelve of the thirteen effects; `stepped-copies` has no module yet. No decision
  needed. For PROGRESS: WB-05 and WB-06 done (reports `docs/reports/WB-05.md`, `WB-06.md`); WB-07 (faster page
  tests) and WB-09 (the page counts flashes) are with builders; WB-10 follows WB-09; an order for stepped copies and
  one for FX-14 come after.
- At WB-06's merge the lane fixed one thing itself, with a test that failed before: the page stopped at "effects must
  be a list", where the Python (AU-02a) goes on and lists "sound must be a list" too. The page ignores the entries of
  a `sound` list, so a sound effect the Python does not have is refused by the Python and taken by the page; the
  Python has no sound effect yet.
- **A flaky test of WB-06's in CI (run 46803411336, on WB-09's branch):** three tests of `waves-video.test.mjs` found
  the canvas after the first jump 93 levels from the page's render of the frame on show. One likely cause is fixed
  in the test helpers: after a jump with no new frame within 300 ms the page draws the frame already on show, and the
  new frame when it comes; the test took the first of those draws for the second. `seekTo` now waits for a draw made
  after the frame near its target was presented. Not ruled out: the WB-02b fault (a frame drawn just after a seek can
  come out blank or stale) is guarded only when a video is opened (`frameReady` in `web/lib/video.js`), not on a
  later jump. If the flake comes back, that is the next place to look, and it would be a fault of the page (a visitor
  would see one wrong frame, and tracers would take it in). `video.test.mjs`'s "a seek while paused draws exactly one
  frame" could also see two draws under the same slow presentation; it has not failed yet.
- **For WB-10, from WB-09's review:** the page counts a swing as added by the effects when the input made no swing in
  the same direction at the same frame. That errs toward counting too much: an effect that makes a smooth flash of
  the input steeper, or delays it by a frame as tracers does, has the input's swings counted as its own (the
  reviewer's probe: 24 of 24 and 23 of 23). So the damper will soften a visitor's own smoothly flashing video seen
  through such effects, as if the effects made the flashes. A slider moved back and forth while paused can trip it
  too (redraws share one second). The lane takes this as the safe side and will say it in WB-10; it is the
  orchestrator's to change.
- WB-11 was started and stopped after a few minutes to keep to two builders in the lane's container while WB-09's
  second round runs; it is resumed after.
- **Correction on the flaky waves video test:** the fix of 0d94c08 (wait for the draw of the presented frame) did not
  stop it: it failed again in CI on 729f869 (run 46809194770), a largest difference of 89 and a mean of 0.38 levels.
  A mean that small means a narrow strip differs, as the moving square's edge one frame off would. The likelier cause
  is the test's reference: a second `<video>` sought to a frame's presented time can show the frame next to it (the
  recorded WebM keeps whole milliseconds). The test now renders the frames at that time and one frame either side,
  all at the same seconds, and takes the closest; a page drawing at the wrong time still fails it (shown: three of
  six tests fail with the page's time forced to 0). Not proven: neither cause has been reproduced here.
- **f3c1666** (2026-12-02): `lane-page` holds WB-09 (the page counts flashes, with nothing shown of it yet) and WB-07
  (one Python process per test file: `npm test` takes about half its time), on top of what main has, and `main` as of
  dd5ef4b. CI success on both jobs, run 46809845109. No decision needed beyond what is written above for WB-10. For
  PROGRESS: WB-07 and WB-09 done (reports `docs/reports/WB-07.md`, `WB-09.md`); WB-11 (stepped copies in the page)
  with a builder; WB-12 (symmetrical texture repetition in the page) next; WB-10 (the damper) after. At the WB-07
  merge the lane fixed WB-09's two Python helpers to the new form (`run(argv)`), with a test that every helper has it.
- **The flaky waves video test: cause found** (the orchestrator asked for it on 2026-12-02, after it failed on
  `au-02b-sound-files-and-command-line` at 5b389e5). Not a fault of the page. The tests rebuild the frame on show by
  seeking a second `<video>` to the frame's presented time (`frameOf` in `web/tests/videotools.mjs`), and a frame's
  presented time and the picture drawn at it agree only to within a frame. A probe played the 3-second test clip,
  kept each presented frame's time and pixels, and sought a second video to each time: in three runs 2, 3 and 4 of 90
  frames came back as another frame, 76 to 80 levels off at the moving square's edge (CI saw 67 to 93, with a mean
  under half a level). A nudge of the seek by 1, 5 or 10 ms lowered the count but did not end it. Loading every core
  with the Python suite beside six runs of the old test did not make it fail here. The mend: `closestFrame` in
  `videotools.mjs` compares with the frame at the time and its two neighbours and keeps the closest, which makes a
  check that the canvas is the frame no longer depend on the seek, and a check that it is not the frame stricter
  (it must differ from all three). `waves-video.test.mjs` (f3c1666) and `tracers-video.test.mjs` use it. The test of
  the tool, `web/tests/frames.test.mjs`, fails with the neighbours taken out. The earlier entry's first fix (0d94c08,
  wait for the draw of the presented frame) stays: it is right, but it was not the cause.
- **60f0135** (2026-12-02): `lane-page` holds WB-11 (stepped copies in the page: thirteen of fourteen effects) and the
  mend of the flaky video tests (e3dc8ce, cause above), on top of f3c1666. CI success on both jobs, run 46811361771. No
  decision needed. For PROGRESS: WB-11 done (report `docs/reports/WB-11.md`); WB-12 (symmetrical texture repetition)
  next; WB-10 (the damper) after.
- **WB-10 was rewritten after its read, and departs from the orchestrator's answers to WB-08 in two places**, both for
  the orchestrator to overrule if it wants:
  1. Answer 1 said a damper on intensity. Intensity does nothing to a single effect chosen with no profile, or to a
     slider the visitor moved (an override holds its value at every intensity), so the damper instead blends the
     drawn picture toward the input frame (`input + d * (render - input)`, a last pass that runs only while `d` is
     below 1). It turns down everything the guard is for.
  2. Answer 3 said a visitor's own flashing video is drawn with a warning and the effects may not add to it. The
     counter's rule leans to counting too much (a smooth flash made steeper or delayed a frame is taken as added), so
     on such a video the damper can act on effects that add nothing. WB-10 keeps the damper acting (the safe side)
     but its words then say the picture was flashing, not that the effects made it, beside the warning that the video
     itself flashes.
  Also found by the read: no profile or effect the page can load today flashes at 2 a second (the shortest wave is 2
  seconds; the reader's search found 1.0 at most), so WB-10's tests drive it with a made-up flashing effect, and the
  guard is for flashing videos seen through effects, sliders moved back and forth, and effects to come. A fall over a
  quarter second holds sources near 4 flashes a second and not faster ones (the reader's simulation: 3.5 to 4.0 from
  sources of 6.5 to 8 a second); WB-10 measures and reports it.
- **A third departure in WB-10, after its second read:** the guard holds `d` while the video is paused, so a slider
  moved back and forth on a paused frame or a still picture is not damped. WB-08's point 6 wanted slider moves
  softened. On a paused frame there is no frame time for `d` to fall in, and redraws never leave the counter's window
  (WB-09), so a guard there would need a clock of its own; the lane left it out and says so. The orchestrator may want
  an order for it.
- **1786b34** (2026-12-02): `lane-page` holds WB-12 (symmetrical texture repetition in the page: fourteen of the fifteen
  effects, all but nystagmus) with the mends from its review, and `main` as of 582ee9c. CI success on both jobs, run
  46819320180. No decision needed. For PROGRESS: WB-12 done (report `docs/reports/WB-12.md`); WB-10 (the damper) and
  WB-13 (nystagmus) with builders; an order for FX-15's `rays` when it lands. WB-12's review found nothing wrong in the
  pixels; the lane added a test that holds the row parity `j & 1` (the test browser's `%` happens to agree for negative
  rows, so a `j % 2` passed every pixel test) and a fold case in `cosSin`'s fourth quarter turn. Two guards (`atan` at a
  cell's centre, the place weight on a frame one pixel wide) can be held only by reading the shader's text on this
  test browser; a graphics card that differs would show them, and none has been run.
- **WB-10 is built** (the guard; report `docs/reports/WB-10.md` on its branch) and is with a reviewer on Opus before it
  merges. Measured through `clip` on a flat grey with a made-up effect that halves the picture in turn: the guard
  holds a source of 4 flashes a second to 2.5 (4 without it), 2 a second to 2.5, and 6.5 and 8 a second to 2.5; at 10 a
  second it gives 3.5, over the limit. A profile that does not flash, on a video that does not flash, draws the same
  bytes with it on and off. Its builder asked three things; the lane's answers, for the orchestrator to overrule:
  1. "Try the effects again" pressed within a second of the last swing acts again at once (the counter's window still
     holds the swings). Kept: the button lets the effects try, and a source still flashing trips them again.
  2. A jump forward of the position resets the counter, as a jump back does. Kept: the frames on either side of a
     jump were not shown one after the other.
  3. Sources faster than about 8 flashes a second at this swing are not held. Kept for now and written down: no effect
     or profile the page has comes near (the most found was 1 a second), and a shorter fall would itself be a visible
     step. If an effect that flashes fast is built, the fall needs looking at again.
- `web/tests/frames.test.mjs` (the lane's test of the tool that rebuilds a frame from its neighbours) failed once in CI
  on WB-10's branch: it asked for the exact step at which the frame is found, and the reads it is made of land a frame
  off now and then. It now asks only that the frame is found among the three, and still fails with the neighbours
  taken out.
- **WB-10's review (Opus) found two ways the guard failed open; it is in a second round.** (1) Scrubbing: every jump of
  the position reset the counter and a jump back restarted it, so a visitor dragging the slider through a flashing
  passage kept the window near empty (the reviewer's model: up to 7 flashes a second through, no act). The lane's
  answer 2 above was wrong and is withdrawn: the guard's counter now runs on the guard's own clock, the drawn time a
  jump does not move, so no seek empties or restarts it. (2) The guard acted only on the area rule (2 flashes in a
  quarter of the blocks), where the Python refuses a render on any one block over 3; a flashing region under a quarter
  of the frame was never softened (8 a second, no act). The line is now either. The fall becomes 0.1 seconds (answer
  3 revised): the reviewer found it then holds every source the test clips can carry, up to 15 a second, at 2.5.
  Still open, as before: a slider moved on a paused frame or a still picture is not damped (WB-08's point 6).
- **383ad9b** (2026-12-02): `lane-page` holds WB-13 (nystagmus in the page: the page draws all fifteen effects) on top
  of 1786b34, with the frames test fix (4624075). Both suites pass here (674 browser tests); CI success on both jobs, run 46821830598, so it is ready for main. For PROGRESS:
  WB-13 done (report `docs/reports/WB-13.md`).
- **The waves video test still flakes, so the three-neighbour mend (f3c1666, e3dc8ce) is not the whole cause.** On
  WB-10's branch, with that mend in, "paused at 0.5 and at 1.5 seconds" failed once in a full run, about 87 levels off,
  and passed on the next run. A canvas that matches none of the frame at the presented time and its two neighbours,
  each rendered at the canvas's time, is either another frame (a stale grab after a jump would be the page's fault)
  or the right frame drawn at another time. Not reproduced here: five runs of the file beside a full `npm test`
  passed, as did 739 of 739 in that suite. What is done: on such a failure the test now says which frame of the clip,
  rendered at which time, the canvas is closest to (checked: with the page made to draw every video frame at 0
  seconds, it names a frame near the right one at 0 seconds). What the lane suspects, unproven: after a jump, a draw
  made before the browser has presented the new frame (the 300 ms fallback) is labelled with the old frame's time
  (`Clip.frameTime` keeps the last presented time until the next presentation), so a profile with a wave draws it
  at the wrong time; if no presentation follows (a jump within the frame on show), that draw stays. If the next
  failure names the right frame at the time before the jump, that is the cause, and it is a fault of the page.
- **For the orchestrator, from WB-14's read, about the Python's `stepped-copies` with `rays`:** at `rays` 0.5 the step
  direction on the centre row left of the frame's centre is a sum of 0 at every angle (the turned ray there is the
  angle's own step reversed), and `directions` falls back to the angle's step. Just below 0.5 those pixels step along
  the angle, just above against it, and the rows next to the centre row swing by about 90 degrees (the reader measured
  91.8, 180 and -91.8 degrees at x 10, angle 180). So a profile whose `rays` passes 0.5, or sits near it, may draw a
  seam along that half-row. The page copies the Python as it is; whether the Python should blend through 0.5 another
  way is the orchestrator's.
- **3552f67** (2026-12-02): `lane-page` holds WB-10 (the page softens effects that flash; reviewed, two fail-open faults
  mended in its second round) and WB-13 (nystagmus: the page draws all fifteen effects), with `main` as of ec08923
  (FX-15, AU-03). CI success on both jobs, run 46828491928; both suites pass here (739 browser tests). For PROGRESS:
  WB-10 and WB-13 done (reports `docs/reports/WB-10.md`, `WB-13.md`); WB-14 (stepped copies' `rays` and eight copies in
  the page) with a builder; the page's `stepped-copies` lacks `rays` and draws at most six copies until it lands. Open:
  the waves video test's flake (above), and WB-08's point 6 for paused frames.
- **WB-14 is merged** (the page's stepped copies take `rays` and up to eight copies, as FX-15 made the Python's; report
  `docs/reports/WB-14.md`). Its picture at `rays` 0.5 (`docs/reports/WB-14/scene-rays-0.5.png`) shows the seam the
  entry above predicted: a thin horizontal line across the left half of the scene at mid-height, in the page's render
  and the Python's alike. The page copies the Python; the seam is the Python's to mend if it is to go.
- **8de6ce3** (2026-12-02): `lane-page` holds WB-14 on top of 3552f67. CI success on both jobs, run 46832921140; both
  suites pass here (802 browser tests). Ready for main. The page's queue from the orchestrator's first brief is done:
  tracers (WB-04), waves (WB-06), the newer effects (WB-05, WB-11, WB-12, WB-13, WB-14), faster tests (WB-07), and the
  flash guard planned (WB-08) and built (WB-09, WB-10). What the lane has left: the waves video test's flake, which is
  waiting for its next failure to say what the canvas held; and WB-08's point 6 (a slider moved on a paused frame is
  not damped), which waits for the orchestrator's word. The lane stops here until it has an order to run.

## 2026-12-02: WB-15, the test video, is building

- WB-08's point 6 is written into `web/README.md` as decided (0be5f6e).
- WB-15 (`docs/work-orders/WB-15-test-clip-in-the-page.md`) was read and mended, and is with a builder.
- **The photograph was not on the page.** The page's test picture is `web/sample.png`, the synthetic `scene`; the
  photograph of `docs/images/` is not under `web/` and so not on the published site. WB-15 adds `web/photo.png`, the
  same pixels as `docs/images/source.png` (CC0 1.0, source and author as `docs/images/README.md` gives them), written
  without its colour chunk so that the browser and Pillow read the same numbers, 538,281 bytes. That puts a picture
  made by someone else on the published site for the first time. If that needs the policies read again first, say so
  and the lane will hold the merge.
- The clip is made in script (no file, no `<video>`): 640 by 360, 24 a second, 10 seconds looping, the photograph slid
  and enlarged there and back by `tools/make_test_clip.py`'s `frame_at`, with a yellow disc like `synth.disc` going
  round twice. One clip, not two choices. The reader measured its own worst block at 1.5 flashes a second.

## 2026-12-02: WB-16 written; two of its parts are the orchestrator's

- Main at 34e9eb8 is merged into lane-page (40a5a68); both suites pass.
- WB-15 is being mended after its review (eight points, and the three `guard-page.test.mjs` flakes, including the one at
  about line 326 that failed on gm-015's head). The photograph goes on the page with its credit line, as answered.
- WB-16 (`docs/work-orders/WB-16-the-page-for-first-time-visitors.md`) covers a, c to i of the list, and the page side
  of b. Two parts touch files this lane's brief forbids (`sensorium/`, `tests/`, `web/profiles/`), so they are left to
  you:
  - **b, the Python half:** a `title` on each effect class, printed by `sensorium effects --json`, held by
    `tests/test_web_manifest.py`, and `web/effects.json` written again. The page will show `title` wherever an entry
    has one, and until then a title made from the name ("Colour suppression"), so either order can land first.
  - **j:** `web/profiles/ketamine.json`'s `about` brought up to date, and the drafts put into `web/profiles/` and
    `index.json` with their captions. The page offers what `index.json` lists and opens on the first one at 0.5.
  If you would rather the lane did these, say so in so many words and which files it may then touch.
- WB-16 was read and rewritten. One thing for you from the read: `tools/readme_screenshots.mjs` (about line 34)
  selects `#effect-list` straight after the page opens. Once WB-16 opens on a profile, `#single` is hidden and the
  script would hang; no test runs it. `tools/` is outside the lane's files.
- WB-17, the rating page, is queued after WB-16, as you asked.

## 2026-12-02: WB-17 written; two places where RATING.md could not be built as written

- **Two scenes, one photograph.** `docs/RATING.md` asks for 2 scenes and names one photograph. WB-17 makes them two
  pans of it: `rise` (`frame_at`'s slide up and enlargement, one way over 12 seconds) and `across` (the same slid
  sideways). Change it if you meant something else.
- **The count before a sitting is minutes, not about a minute.** A 12-second clip is 288 frames, not 48: at the
  adviser's 7 to 15 seconds for 48 frames, 42 to 90 seconds a clip, and a ketamine set has 8 rendered clips, so 6 to 12
  minutes in software before the first trial. Frames cannot be kept (about 150 MB a clip), so a clip is rendered once
  to count and once to play. WB-17 counts the whole set first with a progress bar, and measures the time; on a real
  device it is to be measured.
- Intensity 0.5 for the first set; the set names profiles in `web/profiles/` by file and sha256, and the variant
  without colour suppression is the draft with that effect removed.

**Paused here (2026-12-02, at the orchestrator's request):** lane-page at b703c4e; WB-15's builder finished every point
of the review before the pause (branch `wb-15-test-clip-in-the-page` at 1f199b1, CI passed); the lane has not yet read
its second round or merged it; WB-16 is written and
read, not sent; WB-17's read was stopped part-way and is to be run again on resume. Nothing is merged since 12dee0c.

## 2026-12-02: resumed

- Main 737dc45 merged into lane-page (56b332a).
- **WB-18** (`docs/work-orders/WB-18-guard-page-timing.md`, branch `wb-18-guard-page-timing` at aa38b6e): the three
  guard-page subtests held to the video's own seconds. The guard was not wrong; each test measured the guard's time with
  the wall clock or a count of draws. The mends are WB-15's builder's (proved under a slowed processor) plus one of the
  lane's. CI running; merged into lane-page when it passes.
- **WB-19** (contrast and widen in the page) is written and being read.
- **WB-15** goes back for HK-01: `web/photo.png` becomes a 512 by 288 Lanczos resize of the photograph (about 343 KB;
  the page and the Python must read the same lossless numbers, so it stays a PNG rather than a JPEG), and its report
  pictures become small JPEGs. Nothing is added to `tests/large_files.json`.

## 2026-12-02: WB-18 ready for main

**Ready for main: lane-page at the commit holding this note** (WB-18 merged at ffccc8f, main e0dc727 merged after).
CI passed on ca5f8b3 (run 46908771963), which holds WB-18; both suites pass here on the merge of e0dc727 (npm 802 of
802). WB-18 holds the three guard-page subtests ("Try the effects again", "a jump forward keeps d", the clip that
flashes for 2 seconds) to the video's own seconds instead of the runner's speed. The failures on main's deploys of
e02bff6 and e0dc727, and on lane-page at da47baa (2.7 seconds), were all the old versions. The guard itself was not
wrong. Only `web/tests/guard-page.test.mjs` and the order changed.

Building: WB-15 round 3 (the photograph at 512 by 288, report pictures as JPEG, for HK-01's limit) and WB-19
(contrast and widen). Then WB-16 and WB-17.
- WB-18 went to main ahead of the rest (771ec1d); main 771ec1d is merged into lane-page (597af16), both suites pass.
  If the "Try the effects again" test fails on CI again (it timed out at a slowing of 20 before and after WB-18, cause
  not found), the lane gives the run id here.

## 2026-12-02: WB-15 and WB-19 ready for main

**Ready for main: lane-page at the commit holding this note** (WB-19 merged at 36343e5, WB-15 at 67733b4). CI passed
on 67733b4 (run 46919313814); both suites pass here (npm 899 of 899).

- **WB-15, the test video.** A button "Try the test video" plays a clip the page makes frame by frame from
  `web/photo.png`, the CC0 photograph resized to 512 by 288 (342,282 bytes, under HK-01's limit; it stays a PNG so the
  page and the Python read the same numbers). 640 by 360, 24 a second, 10 seconds looping, a slide and enlargement there
  and back with a yellow disc going round twice. It goes through the video's path (controls, guard, counts) as a
  `TestClip` with `Clip`'s interface; `web/app.js` now listens on `clip.events`. Its frames are the Python helper's to the
  byte; through ketamine and waves they are the Python render's within 2 levels, except pixels that the Python's
  tracers decided by a near tie (relative 1e-5, both sides above 0), allowed up to 8 levels, 2 a frame and 4 frames
  (at 0.5 two pixels use it, 4 levels). Its own worst block flashes 1.5 times a second. Reviewed by an Opus reviewer;
  its points were mended in round 2. The note beside the clip names the photograph, its author, CC0 1.0 and the address
  as text. Look at `docs/reports/WB-15/`: through ketamine at frame 60 the trail has a few small dark specks inside it,
  in the page and in the Python alike (tracers' own).
- **WB-19, contrast and widen.** `contrast` is drawn in the page (the curve on the encoded values, no linear light),
  within 1 level of the Python; `magnification`'s `widen` works, its divisors worked out in script so that `widen` 1
  is the old module bit for bit. Lines outside the lane's files left out of date: `docs/EFFECTS.md` about line 50 ("the
  page does not draw it yet"), `README.md` about line 39 and `CLAUDE.md` about line 33 (each says an effect is left out
  of the page; none is now).

Building: WB-16 (the page for first-time visitors). Being read again: WB-17 (the rating page).

## 2026-12-02: WB-20 written for your reading

`docs/work-orders/WB-20-guard-holds-fast-flashes-and-unread-parameters.md`, from your two findings: part A, the guard
held to 3 flashes in any second at 24, 30, 60 and 120 frames a second and three swing sizes (measured in the browser
first; the lane's starting design acts on swings and falls within 2 drawn frames), for an Opus builder at high effort;
part B, each module's `draws` and a mark on a profile that sets a parameter the page does not draw, with a test that
fails when `effects.json` gains one, for a Sonnet builder after WB-16. It is with a reader now; the lane waits for your
word before building it.

## 2026-12-02: WB-17 rewritten after its read; two choices for you

- **A clip never skips a frame.** In software two sides take 82 to 112 ms a frame against 41.7 at 24 a second
  (measured), and `ketamine.json` keeps earlier frames (tracers), so skipped frames would show pixels nobody counted.
  WB-17 draws every frame in order, once, no faster than 24 a second: on a slow device a clip plays slower than real
  time, and `rate` records it (about 0.35 to 0.7 on CI and the cloud machine). If you would rather clips keep real time,
  RATING.md's fallback (clips made ahead by the Python) is the way; the lane did not choose it.
- **The count before a sitting is about 2 to 3 minutes** in software (9 to 20 seconds a clip of 288 frames, 10 clips),
  measured by the reader, not the 6 to 12 minutes the lane first guessed, and RATING.md's "7 to 15 seconds for 48
  frames" did not hold here (1.8 seconds for 48 frames of ketamine-draft).
- RATING.md lists `answer` and `chosen` both: WB-17 makes `answer` the rater's word and `chosen` the side it points at,
  and adds `refused` (sides refused before the sitting), which RATING.md has no place for. The set and the saved file
  now have their shapes in the order.
- **WB-20 rewritten after its read, for your reading.** The reader modelled the guard with the real counter: the fault
  is the fall over 0.1 seconds (12 frames at 120 a second), not the act line. WB-20 part A now keeps the act line
  (2 flashes) and sets `d` to 0 at once on an act; in the reader's sweep the worst second is then 2.5 at every rate and
  size. The lane's first idea (acting on 3 swings) would have acted on `ketamine-draft` over the test video, whose own
  worst block is 1.5, so it is dropped. The cut at an act is itself one swing, black to white for a source that large,
  at most three times before the stay; the README is to say so. Part B is settled in detail (a module without `draws`
  draws everything; the honest test's companion settings for `period`, `angle` and `size`). The lane builds neither part
  until you say.

## 2026-12-02: the waves-video failure on ba23598, mended (WB-21)

- **Cause:** the page was right. The test rebuilt the frame on show by seeking a second `<video>` to the frame's
  presented time (1.47), and such a seek shows the frame before 2 to 5 times in 90 (measured here); the fallback's
  neighbours 1/30 away missed too, since a recorded clip's frames are not 1/30 apart on a slow runner. The diagnostic
  ("closest in the clip: frame 1.5 at time 1.47") showed the canvas held the right frame at its own time.
- **Mend (WB-21, `docs/work-orders/WB-21-presented-frame-seek.md`, merged at 6f038cc):** the tests read a presented frame
  5 ms past its time; `frame-seek.test.mjs` holds that read to the frame's middle for all 90 frames of a recorded clip and
  fails with the old read (3 of 90). The lane tells you here when CI on lane-page's head is green.
- **Your next job for the lane, `ketamine-6` and `lsd-1` in the page:** `web/profiles/` is outside the files this lane's
  brief lets it change, as it was for the first drafts, which you copied yourself. If you copy them (`ketamine-draft.json`
  replaced, a new `lsd-draft.json`, `index.json`), the lane adds the page's tests that hold each draft to its Python
  render (both pictures and frames of the test video, within the 2-level bound), as an order of its own. Say if you would
  rather the lane made the copies, and name the files it may then change.

## 2026-12-02: after main 9e58148

- lane-page is main 9e58148 plus orders (it fast-forwarded). FX-17's `across`, `angle` and `place` are in
  `web/effects.json` now and the page ignores them: no listed profile uses them (the drafts use only `blur` of
  `visual-acuity-suppression`), so nothing on the page draws wrongly today; WB-20 part B would mark such a profile.
- **WB-22** (`docs/work-orders/WB-22-every-listed-profile-held-to-the-python.md`): every profile in `index.json`,
  read when the test runs, held to `sensorium render` on three stills and the test video's frames 0 to 48. Nothing held
  the drafts as wholes before. Being read; built once your 458525c is on main.
- **FL-03's page port:** the lane will plan it when you say the Python part is pushed. The lane works on a branch of its
  own from `fl-03-grain-under-the-line` and tells you its head; you merge it into that branch (the lane does not push
  your branches).
- Queue as you gave it: WB-22, the grain, FX-17's port, FX-18's once it lands. WB-16 is building; WB-17 waits for it;
  WB-20 waits for your reading.
- **WB-22 rewritten after its read.** Measured: every still of the four listed profiles is within 1 level, but on the
  test video `lsd-draft` at 1 is 6 levels off and `psilocybin-draft` at 0.5 is 3, at the yellow disc's edge. Cause,
  reproduced in the Python: the page keeps 16-bit floats between effects, and `colour-enhancement` magnifies the rounding
  at saturated pixels. The mend is the page's: RGBA32F between effects (the page already requires float render targets,
  and every read is `texelFetch`). WB-22 builds the test first (it fails on those two), then the mend. It may also shrink
  tracers' known limit after a 16-bit input (29 levels); the order measures it again.

## 2026-12-02: the video tests' flakes (WB-23), first

- **Cause:** the reads, not the page. The tests rebuilt the frame on show by seeking a second `<video>`; measured here
  with the page's processor slowed through CDP, the first frame callback after a seek was a stale frame 4 in 89
  (slowed 8 times) and 6 in 89 (20 times), and under the whole suite's load two seeks near one time presented different
  frames (1.093 and 1.103 for a seek near 1.108), and a playing video reports times no seek lands on. So WB-21's 5 ms
  offset could not hold, and no check makes a second video a reliable copy.
- **Mend (WB-23, `docs/work-orders/WB-23-the-video-tests-read-the-frame-the-page-drew.md`, merged at ff94a25):** the
  video tests keep the very frame the page read for its newest draw (`drawnFrame`) and compare with that; a second
  video's read (`frameOf`, still used for frame 0) is taken only in the callback whose `mediaTime` is the frame asked
  for. `video.test.mjs`'s paused test asks for a quiet stretch (a page that redraws while paused fails it, checked);
  the test video's slider-move test was one frame too tight under load and now holds the frames to the frozen frame.
- **Evidence:** `frame-seek.test.mjs` holds every seek-presented frame, unloaded and slowed 8 times, 0 wrong in five
  runs; the whole page suite passed twice in a row here under another builder's load (900 of 900). The lane writes here
  when CI on ff94a25 is green.
- **WB-22's drafts, before it changes anything:** the effect is `colour-enhancement`, after the page's 16-bit floats
  between effects: `lsd-draft` at 1 is 6 levels off (frames 7 to 18, the blue channel at the yellow disc's edge), and
  `psilocybin-draft` at 0.5 is 3 (frames 40 and 41). Stills are within 1 level. WB-22 is building: the test first, then
  32-bit floats between effects.

## 2026-12-02: the queue as cut ("Working fast")

- **WB-23** (the video tests' flakes) is on lane-page; CI on dbce885 failed one check of my own (the test video's pace
  after a slider move was 0.131 s behind the wall clock on CI; a frame is shown only when the page draws it), loosened on
  the slow side only at 83ded62 (a clip at 30 a second is still caught). The lane writes here when 83ded62 is green.
- **FL-03's grain is on `fl-03-grain-under-the-line` at dc9b7d9** (main f3dbf9d merged in first): the page draws each
  cell less the mean of the 3 by 3 round it, on a cell fitted with `span`; `noise.test.mjs` gives `cellSize` the width
  (wide and narrow frames), `ported.test.mjs` tries the size on wide pictures. With the old grain 20 page tests fail.
  Both suites pass here but for main's old `frame-seek.test.mjs` (the read WB-23 replaces), so that branch can fail on it
  until WB-23 is on main.
- **WB-22** is sized down (one clip check per offered profile at intensity 1, the RGBA32F mend, the figures).
- **WB-16** is in its second round. WB-17 (rating) and WB-20 (guard against fast flashes, undrawn parameters) wait.
- The lane keeps out of `web/effects/drifting.js` and `tracers.js` while FX-19 and FX-20 are in them.

## 2026-12-02: WB-23 ready for main

**Ready for main: lane-page at d13ddeb** (CI success: test, browser and result). It holds WB-23 (the video tests compare
with the frame the page drew; a second video's read is verified by its `mediaTime`; the paused test asks for a quiet
stretch; the test video's pace check allows a slow page's lag) and main f3dbf9d. Before and after, as asked: the stale
first callback after a seek was 4 in 89 and 6 in 89 with the processor slowed 8 and 20 times, and two seeks near one time
presented different frames under the whole suite's load; after, `frame-seek.test.mjs` read every seek-presented frame
right in every run, slowed 8 times included, and the whole page suite passed here twice under load and on CI.
WB-16 (the page for first-time visitors, two rounds, reviewed) is merged next, after this note.

## 2026-12-02: WB-16 and WB-22 ready for main

**Ready for main: lane-page at the commit holding this note.** CI passed on be53a44 (WB-16 and main 5a21ca5); WB-22 is
merged after it, and both suites pass here on the merge (npm 951 of 951). The lane writes here if CI on this head fails.

- **WB-16, the page for first-time visitors.** It opens on the photograph through the first listed profile at 0.5 (one
  draw, no sample first), with plain titles, no backticks, the intensity under the picture, folded effects and "About
  these figures", "(held)" only with a profile, "Hold to see the original" (an overlay of the input, never a render, by
  pointer, touch and keys, ending on blur), a short notice when an effect needs motion, and a favicon. Reviewed by an
  Opus reviewer; its eight points mended in round 2. At 320 by 568 with a profile, the test video and the guard's words,
  the held part leaves 123 pixels in DejaVu Sans against the 120 asked: thin, and tested. Left out of date outside the
  lane's files: `tools/readme_screenshots.mjs` selects `#effect-list` at once and would hang on the new first load, and
  `web/README.md`'s line on what `profiles/` holds.
- **WB-22, every offered profile held to the Python, and 32-bit floats between effects.** Before: `lsd-draft` at 1 was
  6 levels off on the test video and `psilocybin-draft` at 0.5 was 3, scattered pixels inside the yellow disc, the blue
  channel, no band, seam or cast; the Python rounded to 16 bits between effects gave the page's pixels exactly. After
  RGBA32F between effects (one format in `web/lib/render.js`): 1 level each, mean 0.0001, and tracers' known gap after a
  16-bit input fell from 29 levels to 1. Not slower in software. No bound other than 2 levels was needed. The test reads
  `index.json` when it runs, so the drafts that start with tracers are held when they reach main.
- **CI on 71c2a05: success.** The head of the note above (a00c06a) failed one check of the lane's own: the scan in
  `frame-seek.test.mjs` found 75 seek-presented frames on CI against an asked 80 (under load some frames are presented
  by no seek); it now asks for half the clip, since the count only shows the scan worked. **Ready for main: 71c2a05**
  (WB-16, WB-22, main 5a21ca5).

## WB-32 done (2026-12-03)

Branch `wb-32-keep-settings` (from `ccr-3336c323-o8d9o0` at 9f0fb73), head **3fc22a4**, **CI success** on that head
(changes, test, browser, rate-count, result; quick skipped). Report: `docs/reports/WB-32.md` on that branch.
`web/lib/settings.js` and `web/tests/keep-settings.test.mjs` are new; dropping the curve scaling fails the first test.
For the merge: that branch does not hold lane-page's WB-16 and WB-22 (71c2a05). The new controls sit under the profile
list, above the intensity, 192 pixels tall at 390 wide, so WB-16's "intensity in the first screen" test may need a look
when the two meet. Noted that WB-31 and WB-33 go to the outside builder; this lane takes nothing more unless sent.
