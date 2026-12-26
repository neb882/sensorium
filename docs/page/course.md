# The page: the course

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## The course

WB-30 built the come-up; WB-38 added the come-down and made the two a course. Beside Intensity, for a video and the test video
and not for a picture or with no profile, two lists: "Come up" (`#rise`: None, Over the first fifth, Over the first third, Over
the first half) and "Come down" (`#fall`: None, Over the last fifth, Over the last third, Over the last half). The come-up, the
hold at the intensity set and the come-down together are the course. A line under the lists says what it does, how many loops
of the video it runs over, and that a saved video is one pass. It is the command line's `sensorium render --rise` and `--fall`
(`sensorium/render.py`, `course`) on the page.

- **The shape and the shares.** The frame at `t` seconds of the course is drawn at the intensity set times the lower of
  `s(t / rise)` and `s((length - t) / fall)`, with `s(x) = x * x * (3 - 2 * x)` held to 0 to 1 (`course` in `lib/profile.js`,
  the Python's to the last bit). `rise` and `fall` are the lists' shares of the course's `length`. Standing: the shape is the
  command line's, itself a guess (nobody has rated it); the shares offered are guessed.
- **The length, across loops.** With a come-down, a video's course runs over the fewest whole loops of it that last at least
  `LEAST_COURSE` seconds, 30 (guessed; `courseLoops` in `lib/profile.js`): the built-in 10-second video runs one course over
  three loops, 10 seconds up, 10 held and 10 down with a third and a third. Then the course starts again. A video of 30
  seconds or more runs one course over one pass. With no come-down the course is one pass of the video, and the climb comes
  again each time round, as WB-30's come-up did: a link or a memory of before WB-38, which has no come-down, draws as it did.
  [The builder's choice: the order asked for both, a course over several loops and an old link drawn as it did, and a
  come-up that is a share of a 30-second course would have tripled an old link's climb on the test video.] With both lists
  at None there is no course and nothing changes from before WB-38.
  The page counts the loops from the frames it is shown (`seeLap` in `app.js`): the time of the frame on show going back by
  more than half the video, with no move by the visitor, is a loop. A chosen video loops by itself, as the test video does
  (WB-53, `video.loop` set in `openVideo`): from the visitor's first press of Play it plays round until they pause it, and
  the course goes on through its loops and starts again with no press. A paused video does not start by itself; one paused
  and dragged to its end is drawn with the video's length as its time (`Clip.frameTime`). A move of the position slider, or
  by the keys, stays in the loop the video is in, a move to the end while it plays included: it wraps at once and counts no
  loop. After a move a frame is counted only if its time is within half the video of the time moved to (HK-26): a frame
  the browser presented from before the move, whose callback runs after it, is passed over and does not send the course
  back a loop. The limit left: if the video wraps before any frame near the time moved to has been counted, that wrap is
  not counted, and the course stays a loop behind until the next wrap. A new video starts its course from the start.
- **Where it starts (PF-05).** The course starts where the video stands when the visitor chooses something, so that a press shows
  whatever second of the video it came at. `courseSeconds` in `app.js` counts from that start (`state.from`, which can be under 0),
  round the length of the course, and every reader of the course goes through it. The video is not moved. The seconds here are guessed.
  - The first come-up after a choice lasts 3 seconds (`QUICK_RISE`), or the visitor's own where that is shorter. Once the course starts
    again it is the list's. It changes at no other moment, since what happens at the top is timed from the come-up's end (`seeCourse`).
  - At the answer to the flash notice the course is at 0. At a press on a substance while the video plays it is at 1 second, about a
    quarter of the way up. Over a paused video, a chosen one that was never played included, it is just past the come-up, so
    that the paused frame shows the substance at the intensity set. Play does not move the start (`beginCourse`).
  - The opening video counts as playing while it is only about to play. Where the device asks for reduced motion it waits, and is drawn whole.
  - A choice in "Come up" or "Come down" puts the plain course back, from the video's start.
  - The blinks go by the course (FX-100), so they start with it. In the first round after a choice a blink that begins before second 4 of the course is
    passed by whole, eyes open (`state.held`): 3 seconds after a press over a playing video, and 1 after a paused one, which stands at
    3.05. [Held 3 seconds on from there too, the first spell went by unseen in 133 of 200 versions of ketamine and the eyes never shut in that
    round.] At the answer to the notice it is second 3. Cut in where the hold ends, a blink would shut the view at once, with no lids coming down.
    `heldOpen` tells the `blinks` effect `held`, which leaves such a blink out of all it says: what it draws, its linger, and the shuts by
    which people and things come and go (`shutsOf`). The sound's worker is sent the same second. With no come-up nothing is held, in either.
  - On a paused frame, in a course with a come-up, a blink that is under way is held open, its linger too: `heldOpen` gives the blinks a `closed` of 0. Play then
    shuts the view in the next frame, with no lids coming down. Outside a blink a pause changes nothing. [The `open` of `Session.frame` alone
    takes away the closed picture and not the lids, which the `blinks` effect draws itself.] The visitor's "Close your eyes" is heeded.
  - Where a choice moves the start under the frame on show, back or forward, the session is given up, as at a move of the position.
  - A move of the position back over where the round began, or, in the first round after a choice, over the place of the choice, begins the course
    again at the place moved to, as a choice there would (`moveCourse`): just past the come-up while paused, a second in while playing. It
    would else be at the end of the course, or low on the climb, and a paused picture would go plain. Any other move leaves the course as it is.
  - Where the visitor's own come-up is no longer than the short one, and no blink that would be seen is passed by, one sound serves every round (`oneSound`).
  - The camera, a picture and a saved video have no start of their own.
- **The picture.** Each frame is drawn at the intensity of its own time in the course, with the waves read at the time in the
  course too, as the sound's are, and at that intensity: a wave runs on from loop to loop and does not start again
  ([timing.md](timing.md), "Waves and time"). The steady parameters are read at the intensity set
  (`profileValues(..., hold)`), as the Python's `use.values(now, seconds, intensity)` does. A steady parameter that is also
  a strength (`march` of `colour-shifting`) is handed its share as well, `march_share` (`valuesOf`): its curve at the
  frame's intensity over its curve at the intensity set. `colour-shifting` weights the march's turn by it, so that a
  come-down ends on the input (`docs/PROFILES.md`, "Steady parameters"). The sliders show the values of the frame on show.
- **One clock, across the loops** (FX-100). Every effect, the follow, the settle and the flash guard are told a frame's second in
  the course (`courseSeconds` in `app.js`), and nothing is made new where the video goes round.
  - What goes on over a loop: the session with its trails, its follow, its people, insects and places, the number of the spell and
    so what is behind the lids, `rest`, and the guard's count. The blinks lie on the course, as the sound's do.
  - What gives all of it up: the course's own time going back, which is where the course starts again at intensity 0, or a change of
    "Come down" that takes its time back; and a move of the position, a choice that moves the course's start, another version, another profile, another size, and a Compare
    let go after the video went on.
  - A video whose end is another picture than its start is, at its loop, what a cut inside a video is.
  - The video's own second is read for the features of its sound that a parameter hears (`heardNow`), for the camera's warm-up, and
    to tell whether a paused frame is the one drawn already. The two clocks are one only where the course starts at
    the video's start and the video does not loop under it.
  - Until 2026-12-25 the effects were told the video's own second and all was made new at each loop: on the opening scene a spell was
    cut off at 10 and at 20 seconds, or the eyes never shut. `docs/reports/FX-100.md` has the figures.
- **The number beside Intensity.** While a course climbs or falls, it shows the frame's own intensity and the one set, for
  example "0.32 of 1.00" (`#intensity-now`, then the `<output>`). While it holds, and with no course, it shows the one number.
  The slider's thumb stays at the intensity set. The frame's part is `aria-hidden`, so that a screen reader is told the
  intensity set and not a new number on every frame.
- **The sound.** Over a course of several loops the track the sound worker makes is that many loops long: the sound the
  effects start from laid end to end, through the profile's `sound` list with the rise and the fall in seconds of the whole
  (`renderSound(..., { rise, fall })`, the worker's `loops`). That is `render_sound` of the same laid-end-to-end sound
  (`tests/sound-page.test.mjs`). The player plays it at the loop the picture is in (`SoundPlayer.lapAt`, `timeOn`). A track of
  another length (a course turned on or off) comes in whole, as after a change of levelling, and not with a crossfade. The
  caps the guard holds it to are those of the laid-end-to-end sound, which the test holds under the caps of one pass.
  The track has the picture's start and its short come-up ([sound.md](sound.md), "A course that starts at a press"). From the end of the list's
  come-up on, the two tracks are the same: there the page asks for that of the list's, so that it is in place before the next round. A
  sound that follows the picture's places (DMT's) differs all through the top, and is asked for as the come-down starts (`slowSoundFrom`).
- **Save video.** A saved video is one pass of the video, so its course runs over the video's own length once, with the same
  shares: its picture is drawn and its sound made with the rise and the fall in seconds of the video. The line under the
  lists says so. (Saving the whole course over several loops is not built.) The flash count of the saved file and the live
  guard are as they were: they count what is drawn.
- **The camera** has no end. "Come up" takes its share of 60 seconds (12, 20 or 30), timed from when the camera started, and
  climbs once ([camera.md](camera.md), "The camera"). "Come down" is hidden for it.
- **A view that builds at rest** (FX-51, `docs/PROFILES.md`, "A view that builds at rest"). A profile with `settle` draws each
  new frame's effects, but `blinks`, at the course's intensity times a factor (`createSettle` in `lib/settle.js`): it climbs
  while the view rests, falls back while the scene moves (since FX-55 read from the speed of the session's follow over about
  half a second, `out.moved.speed`; each caller asks the session for the follow with `follow: true`), when the follow sees a
  cut (`out.moved.cut`) and when the eyes open after a blink or the visitor's button, and swells with a slow wave of the time
  in the course. `profileValues`
  is read through `settledValues` in `lib/profile.js`. The live draw (`renderClipFrame`, `state.calm`, made with the session
  and set back to rest in `dropSession`), the saved video (`drawAll`, its own) and `window.sensorium.clip` with `settle: true`
  apply it; the closed list, the darkness, the sliders and "What am I seeing" keep the course's intensity. `Session.frame`
  gives the frame's eye weight `w` for it. The sound's worker (`player.js` sends `settle` with `comeup`) and the saved video's
  sound take the swell alone (`atPoints` in `lib/sound/render.js`). Standing: guessed.
- **A come-up that slows over a stretch** (WB-47, `docs/PROFILES.md`, "A come-up that slows over a stretch"). A profile with
  `comeup` (`{from, to, share}`) and an intensity set at or over `to` re-times the climb so that the stretch of the slider from
  `from` to `to` takes `share` of the come-up (`climb` in `lib/profile.js`, the Python's to the last bit). `courseDark`,
  `courseHeard`, `course` and `comeUp` take it as a last argument; the picture, the sound's worker (`player.js` sends it with
  `comedown`), the saved video and the blinks' view read the same course. Standing: guessed. The come-down and the shares
  offered are as they were.
- **A come-down by way of black** (WB-40, `docs/PROFILES.md`, "The come-down by way of black"). A profile with `comedown`
  comes down through black: `courseDark` in `lib/profile.js` (the Python's `course_dark` to the last bit) gives each frame
  an intensity and a darkness. Every caller of the course for a picture uses it: the draw (`frameCourse`, `renderClipFrame`),
  the sliders, which follow the picture's intensity, the number beside Intensity, and Save video (`drawAll`).
  `courseState()` gains `dark`. The darkness is drawn by `Session.frame`'s `dark` option in `lib/render.js`: the finished
  frame, after the flash guard's blend, is multiplied by `1 - dark`, in what is shown, read back and counted, and with every
  effect off too. The two programs that learn it set it on every pass, so that compare with the original is never dark.
  The sound's values follow `courseHeard` (`atPoints`), which is not dipped, and the sound worker is sent the profile's
  `comedown`. The line under the lists ends "Set above 0.5, this profile comes down by way of black.", the figure being `comedown.from`, where the profile has `comedown` and
  a come-down is chosen.
- **What an effect is told of the course** (WB-40). In a course the effects' `info` gains `sinceTop`, the course's own seconds
  less the come-up, and `topLasts`, the course's length less the come-up and the come-down, never under 0 (with no come-down,
  the length less the come-up). The camera's course has no length, so it has `sinceTop` alone; with no course neither is
  there (`courseInfo` in `lib/profile.js`). `geometry` reads both, for its places and the being at the top (`placeAt` and `turnOf` in
  `effects/geometry.js`), and so does the sound that follows its places (`placesAt` in `lib/sound/render.js`). `info.seconds` is the
  second in the course (FX-100).
- **On by default.** A visitor with nothing kept starts with a third up and a third down (`DEFAULT_RISE`, `DEFAULT_FALL` in
  `app.js`), and that is not written to memory until the visitor changes something. What the visitor chooses is remembered
  ([settings.md](settings.md), "What the page remembers"), with the mark `course: 2` (WB-39). A memory without the mark was kept before the course
  was on by default for everyone, when None was the page's default and every change of a setting wrote it again, so a None
  kept then cannot be told from a choice: both lists take the defaults, whatever it holds (`rememberedCourse`), and the next
  change of a setting writes the mark. A memory with the mark keeps what was chosen, None included. A link with no `down`, one
  made before WB-38 among them, has no come-down, and one with no `up` no come-up. The rating page and its sets are not touched.
- **Intensity 0** is the input unchanged, whatever the course. A frame at 0 seconds of a climb is the input too.
- **The tests' pages.** `openPage` (`tests/support.mjs`) keeps a course of None in memory, with the mark, before the page
  starts, as it answers the flash notice, so that the tests written before WB-38 see the page they were written for; the tests of the
  default open with `course: null`.
- **Checks.** `tests/come-up.test.mjs` holds frames of the test video's first loop drawn under a course to the Python's render
  of the same frame with a rise and a fall over 30 seconds (`render_at.py`), within the bounds of the other page-against-Python
  tests (2 levels, mean 0.5; measured: 1 level, mean 0.0000); plays the test video through its three loops (late in loop 1 on
  the climb, loop 2 at the intensity set, late in loop 3 near 0 and the Python's render there); holds the number beside
  Intensity; frame 0 and intensity 0 as the input; and a saved file's frames within 3 levels on average of the Python's render
  of the same frames with `--rise` and `--fall` (measured: 2.1). `tests/press.test.mjs` holds the start, the short come-up and the blinks held open. `tests/sound-page.test.mjs` holds the page's track under a
  course to `render_sound` within 1e-5 (measured: 1.5e-8), and the saved file's sound to the render with the rise and the fall.
