# The page: the test video

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## The test video

Under "Use your own", below "Choose a picture or a video" and "Camera", are three scenes to start from (WB-60): "Burnt
hillside", which every visit opens on (`OPENING` in `lib/test-clip.js`, WB-62, at the owner's word of 2026-12-22; the moss
before), "Moss path" (`#test-video`) and "Bedroom". This page calls the clip on the moss the test video, since it is the one
the tests and the rating page are built on. Each plays a clip that the page makes itself, so that
a visitor can try the effects on something that moves without bringing a file. No video file exists: no video file is
committed, and no sound file but the readings of `sounds/voices/` (`tests/test_rules.py` fails if one is). `lib/test-clip.js` makes each frame in script from `photo.png`
([web/README.md](../../web/README.md), "Files"), by plain arithmetic on its bytes, with no use of the graphics card, and `tests/testclip.py` makes the same
frames in the Python. The tests hold the two to the same bytes. Its sound is its place's, made in script too ([sound.md](sound.md),
"Sound").

- **The clip.** 640 by 360, 24 frames a second, 240 frames, 10 seconds, looping. Frame `i` is at `i / 24` seconds,
  which is the `seconds` the effects are given, as `sensorium render FOLDER --fps 24` gives frame `i`. The photograph is slid
  by 0.1 of the view's height and enlarged by 5 percent, there and back (`frame_at` of `tools/make_test_clip.py` at `u = t /
  5` up to 5 seconds and `(10 - t) / 5` after, in 64-bit floats, rounded half to even). Three small
  lights drift over the moss, each round its own ellipse a whole number of times in the clip, so that trails have something to
  follow (`LIGHTS`; a flat yellow disc until 2026-12-22, WB-58). The head of `lib/test-clip.js` has every number.
- **The other two scenes** (`PLACES` in `lib/test-clip.js`; [web/scenes/SOURCES.md](../../web/scenes/SOURCES.md) has their
  sources). They are the same clip in every way, its slide, length and size, made from `scenes/room.jpg` and
  `scenes/hillside.jpg` with no lights, and each has a sound of its own ([sound.md](sound.md), "Sound"). They are here because the deliriant and ketamine drafts were made for rooms, and a view
  with a sky shows what a wood does not. "Save video" saves the scene on show with its sound (WB-72), and stopping the camera goes back to it. Another
  scene chosen while a video plays goes on playing; chosen while nothing plays, it waits on its first frame. The hillside is
  read as the page starts. The pictures of the other two are fetched when "Use your own" is first opened, and the moss
  photograph itself when it is pressed. `tests/places.test.mjs` and `tests/opening.test.mjs` hold all this.
- **How it is loaded.** As a chosen video is: the newest choice wins (a second press, or a file chosen while the photograph
  is read, leaves one clip), what was on show before is let go of, the guard and the counts start afresh, the transport and
  the note about saving a video show, and the clip starts paused at frame 0. Choosing a file afterwards lets it go. The
  photograph is read once: the hillside's as the page starts, beside its lists (PF-05), and another's on its first press.
- **The words.** While it is loaded, and only then (not beside a visitor's video), `#test-video-note` beside the picture
  gives the photograph's title, its author and CC0 1.0, in the page's small text, or for another scene what its picture is a
  frame of and its licence (`PLACE_CREDITS` in `app.js`); About gives each with its address (WB-58). It is kept that short so that on a phone of 320 by 568, with
  the guard's words showing too, the held top part leaves at least 120 pixels for the controls (`tests/test-clip-phone.test.mjs`);
  what the clip does (above, "The clip") is said here and not on the page. The address is written without its scheme, since
  no file of the page may name another site with one (`tests/ui.test.mjs`).
- **Its clock.** `TestClip` has what the page uses of `Clip`, with the same meanings. The frame on show is a whole frame, and
  its index changes in two places only: the animation-frame step inside `watch`, and `seek`. `frameTime`, `time` and `grab()`
  read that index, so a frame's pixels and its second always belong together. Playing, the index is `(start + floor(elapsed
  * 24)) % 240`, from `performance.now()` since `play()` or a seek; a frame the page is too slow to draw is skipped, as a
  video's is. A seek goes to frame `floor(seconds * 24 + 1e-9)`, held to 0 to 239, exactly: the position slider lands on the
  frame it names. `grab()` hands out a copy of the kept frame, and the last frame made is kept, so a redraw does not make it
  again.
- **The loop.** After frame 239 comes frame 0, and the clip's second goes back. Under a course of several loops, which is the
  default, the second in the course goes on and so does the session, with its trails (FX-100, [course.md](course.md), "The course"). Where there is no such
  course, and where the course starts again, the time goes back (`renderClipFrame` in `app.js`): the session is given up, so
  tracers' memory starts again at frame 0. A chosen video does the same at its own loop.
- **Flashing.** The clip's own flashing, counted by `sensorium flash` over its 240 frames at 24 a second, is 1.5 flashes of
  the worst block in a second (in the second from 2.46 seconds), with no block over the limit and the same over two loops
  back to back. The hillside's, which has no lights, is 0.5, in the second from 0.46 seconds (2026-12-22). The effects' frames are counted by the guard as a video's are.
- **For tests.** `window.sensorium.testFrame(i)` is a promise of frame `i` as an ImageData (`testFrame(i, 'hillside')` of another scene), made by the code the test video
  plays with, so that a test can feed `clip(...)` the frames the page plays.
