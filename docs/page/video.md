# The page: video

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Video

"Choose a picture or a video" takes either, and so does a file dropped anywhere on the page. A video is played
by one `<video>` element on an object address made for the file (the Content-Security-Policy allows `blob:` for
media and no other source). While it plays, each frame the browser presents is read through a 2D canvas, so the
browser's own decoding and colour handling apply, and is drawn through the profile or the chosen effect at the
settings of that moment. A slider moved while it plays changes the next frame drawn. Ten seconds of the camera, once recorded, open
as a chosen video does (WB-76, [camera.md](camera.md)).

- One `Session` (`lib/render.js`) serves a video for as long as the video, its size and the profile stay the same.
  A new profile, an effect picked from the list or a clip of another size makes a new session, and the numbering
  starts again at 0. Moving a slider or the intensity does not make one.
- A jump starts every effect's memory again. A move of the position slider is a jump: the page gives up the session
  when the slider moves, so the next frame drawn is number 0 of a new one, tracers comes out of it unchanged, and
  trails build from there. No draw is made from that moment until the move has finished (`seeked`) and the browser has
  presented a frame, so that a draw that was already asked for (a slider, the pause's redraw) does not take the frame
  from before the jump into the new session. A busy browser can tell of the last frame from before the move after the move has begun. A frame
  nearer in time to the one told of before than to the place moved to is therefore not taken for the new one, unless it is within a tenth of a second of that place
  or no later than the one before (`fromBefore` in `lib/video.js`, HK-37). If no frame is taken, because the move landed on the frame on show or its frame was refused
  wrongly, the frame then on show is drawn 300 ms after `seeked`. A video that plays waits those 300 ms for its next frame even where one was told of during the move, since in
  a drag that one can be the last step's. Where it has told of none by then it waits on, since the picture would be drawn as of the old place. A course that starts again is a jump too, and so is a video with no
  course over several loops that plays on from its end: it is told by a new frame whose time in the course is before the one drawn last, and
  that frame is the first of the new session. Under a course of several loops the video going round is no jump, and the
  session goes on (FX-100, [course.md](course.md), "The course"). (The
  video's own `seeking` event is not used: it can come after the first frame of the new place has been presented.)
- What an effect is handed for a frame, `info = { index, seconds, repeat }`:
  - A new frame is one the browser has presented that is not the frame drawn last. Its `seconds` is the frame's second in the
    course (FX-100): that frame's own presented time (`mediaTime`, from `requestVideoFrameCallback`) and, under a course of several
    loops, the loops before it, counted from where the course starts. It is never taken from the video element's `currentTime`, which
    can lie behind or ahead of the frame on show. Its `index` is 0 for the first frame of a session and one more than
    the last new frame after that. `repeat` is `false`. The times of new frames only rise while the video plays
    forward or is moved forward. A jump back with the position slider, the course starting again and a
    change of "Come down" are the ways a time goes back, and each begins a new session.
  - A redraw of the frame already on show (a slider or the flash box moved while paused, or the pause itself) is
    handed the same `index` and `seconds` as before and `repeat: true`. An effect with memory takes a frame in
    when `repeat` is `false` and, when it is `true`, draws from what it remembers without taking the frame in again.
    Tracers holds memory and uses `info`, and so do apparitions and projections, whose follow (`lib/follow.js`, FX-45)
    remembers the last frame's small picture and returns the last answer again on a redraw. The others ignore it,
    apart from the time that brightness alteration and visual noise read.
  - FX-62: every effect's `info` also has `shut`, how shut the lids are at this frame (0 to 1, the closedness of the
    profile's first active `blinks` times its `closed` strength, from `blinks`' `shutOf`, whether or not the profile has a
    `closed` list), and `spell`, the number of that blink (`Schedule.event`'s first number). With no active `blinks`, and
    for a still picture, they are 0 and null. The frame where every effect is off hands the same to `observe`.
    `object-alteration` reads them.
  - In a browser without `requestVideoFrameCallback` the time is `currentTime`, read when the animation frame
    notices that it has moved.
- **The size it is drawn at** (WB-29, WB-51). A chosen video or picture is drawn with its longer side capped, the other side in proportion
  and rounded: a video of 1920 by 1080 is drawn at 1280 by 720 under a cap of 1280. A choice under Tune's Playback (`#draw-size`)
  gives Auto (the default), Full (the video's own size), 1280 or 640. The three fixed choices are never changed by the page. The frame is made smaller by the browser's own scaling as it is read through the 2D
  canvas (`Clip.limit`, `lib/video.js`), so the effects, the flash count and "Save picture" all work at the drawn size. A new
  size makes a new session, as a clip of another size does. A video already within the cap is drawn at its own size, and the
  opening video and the other scenes (640 by 360) have no choice. "Save video" draws at the video's own size, whatever is chosen here, or at the size chosen in the Save panel. In the tests' Chromium,
  which draws WebGL in software, lsd-draft at 1 on a 1920 by 1080 clip drew 0.12 new frames a second before the cap and 0.52
  at 1280 by 720 (`web/tests/measure_live_play.mjs`, since removed, on a machine other work shared, 2026-12-03; `docs/reports/WB-29.md`).
- **Auto** (WB-51, `lib/keepup.js`; every figure guessed). Auto starts at a cap of 1280 and steps down when the play falls
  behind, to 960, 640 and 480: three steps at most, and never below 480. A rung that would not change the drawn size is not a
  step, so a video of 800 by 450 goes from its own size to 640 and then 480, and a video within 480 never steps. It only steps
  down. The cap goes back to 1280 when another video is chosen, when the profile changes, and when Auto is chosen again
  after another choice; the intensity, "Another version" and an effect shown alone leave it as it is. The camera under
  Auto is drawn at 1280 and never steps, and the test video has no choice.
  - **Falling behind** is judged as each new frame of the playing video is about to be drawn, from the frames the video
    showed by then (`presentedFrames` of `requestVideoFrameCallback`, which `Clip.watch` passes to its callback) against
    the new frames drawn. A step draws that very frame smaller. Where the browser cannot count the frames shown, they are
    taken from the video's time at an assumed 30 frames a second, so a video of under 30 frames a second can be judged
    behind when it is not.
  - Nothing is judged while the video is paused, after a seek, while the tab is hidden, or in the first second after
    play starts, a seek ends, the tab is shown or the size changes. The count starts at an anchor: the first new frame
    after play starts or the tab is shown, or the second after a change of size or a seek (a new size and a seek back make
    a new session, whose first frame is slow), moved on to the last new frame within that first second.
  - A judgment is made over 2 to 3 seconds of frames after the anchor. The page steps down when it drew under two in
    three of the frames shown and under 20 new frames a second. So five in six or more never steps; under half and under
    10 a second steps as the draw in progress 3 seconds into judged play ends, however slow the draws are; and a video of
    60 frames a second drawn at 30 does not step. In the tests' Chromium, which draws WebGL in software, the LSD draft at 1
    on a 1280 by 720 clip stepped to 960 at the end of the first draw after Play, 2.5 seconds in (2026-12-08, on a
    machine other work shared).
  - While Auto has stepped down, the note under the picture (`#preview-size`) says the picture is drawn smaller, at the
    size drawn at (`640 by 360`), so that it keeps up with the video, and that "Save video" draws at the size its own
    panel gives. Its words change only at a step.
- **No whole frame is read back** while a video plays (WB-29). `Session.frame(..., { read: false })` draws the frame onto the
  canvas and reads back only the flash count's 576 block means; "Save picture" reads the frame from the canvas when it is
  pressed. A still picture is still read back whole, as `window.sensorium.render` gives its pixels.
- **The timing line** (WB-29). With `?timing` at the end of the page's address, a line under the picture (`#timing`) gives,
  over the last 5 seconds of a video's play, the mean milliseconds a frame takes to read from the video, to draw (the upload and
  the effects, waited for by a read of one pixel of the result), to follow (the session's one follow: its small picture and
  its read-back, WB-52; 0 with no effect that follows, and not in the draw's figure), to count (the block means and their read-back) and to read back
  whole (0 in live play), with the new frames drawn a second and the size drawn at. It is for reading on one's own device.
- **A video that waits for Play is drawn changed (PF-05).** A chosen video waits on its first frame, and that frame shows the substance at the
  intensity set: its course stands just past the come-up ([course.md](course.md), "Where it starts (PF-05)"). Until then it was drawn at 0, so it looked
  unchanged. Play goes on from there.
- **A picture the visitor chooses is a clip too** (WB-66, `StillClip`, `lib/still-clip.js`), so that what moves with time in a
  profile moves over a photo. It plays at once, or once the flash notice is answered; where the device asks for reduced motion
  it waits at second 0, drawn, for a press of Play. After the camera is stopped it comes back from second 0.
  - Its clock gives 24 frames a second and runs on without an end or a loop, so no effect meets a seam. A frame the page is too
    slow for is skipped. Left and Right move its second by 5, not below 0 and with no top.
  - It has no length, so it has no course, no position slider, no time and no note on the preview. It has no sound. "Save video" offers 10 seconds of it (WB-72, [saving.md](saving.md), "Saving a chosen photo as a video").
  - It is drawn within "Drawn at", Auto included, as a video is. It is decoded once, and made smaller once for each size.
  - **Paused, it is drawn sharp** (WB-70, `sharpen` of `app.js`). Where Auto has made it smaller, a photo that has stood paused for
    half a second (guessed) with nothing changed is drawn once more at its own size or 1280 pixels on the longer side, whichever is
    less. It is drawn by itself, as "Save picture" draws it, off the screen, and then shown. So the paused, sharper picture has no trails and none
    of the slow swell of a profile's `settle`. It is softened as the flash guard left it. A change draws at Auto's size at once, and the half
    second starts again. Nothing is redrawn while Compare or "Eyes closed" is held or the graphics are lost, and a size chosen by
    hand stays. Play goes on at Auto's size, in the session it had, trails included.
  - Where the device cannot draw the larger one, the smaller stays, nothing is said, and it is not tried again for that photo.
  - To a clip, second 0 is in the middle of a blink. So a photo that has been neither played nor moved is drawn alone, as the
    sample picture is (`fresh`), and does not wait in the dark. Once played, its first frames open from that blink.
  - "Save picture" draws it at the size the Save panel gives ([saving.md](saving.md), "Saving a chosen picture").
  - The sample picture a visit falls back to, and what `window.sensorium.render` draws, are stills at 0 seconds as before.
  - `tests/still-clip.test.mjs` holds all of this.
- A video whose size changes while it plays is not handled: the page reads the size when the file is opened.
- If drawing takes longer than a frame, the frames that were presented meanwhile are not drawn: the next draw is
  of the newest. Nothing queues.
- The video's sound plays as it is, unless the profile has a `sound` list ([sound.md](sound.md), "Sound").
- For a video, "Save picture" saves the whole frame on show as it is drawn, at the capped size: what was on show, tracers included.
  "Save video" saves the whole video at its own size, or at the size chosen in the Save panel ([saving.md](saving.md), "Saving a video").
- A file the browser cannot play is refused with a message that names MP4 with H.264 and WebM. The object address
  of a file is released when another file replaces it, and at once for a file that could not be played.
- `window.sensorium.lastRender()` is the last picture drawn through the API, not a video's frame. A test reads a
  video's frame from the visible canvas.
- The page listens for `play`, `pause`, `seeked` and `ended` on the clip's `events`: for a chosen video that is the
  `<video>` element itself, and for the test video ([test-video.md](test-video.md), "The test video") and a chosen picture an object of their own, so that nothing that is not a video is
  called one. None ever fires `ended`, since the videos loop (WB-53) and a picture has no end: the listener is kept and does no harm.
