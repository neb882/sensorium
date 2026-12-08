# WB-54: the camera that faces the room, and a button to flip it

> **Status 2026-12-08:** built on `wb-54` (c66e66a, CI passed) and merged into the session branch (1952588). Not tried on a phone. Written by the main session after the owner's question, with a reader's twelve findings written in.
> **2026-12-08:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-54`, from the commit this order is on.

**Why.** The owner's word of 2026-12-08: "With the camera feature, are you able to flip the camera? Right now it's just
using the selfie camera on my phone". `openCamera` (`web/lib/camera.js`) asks for `video: { width: { ideal: 1280 },
height: { ideal: 720 } }` with no word on which camera, and a phone then gives the front one. The camera view is a
replication of the room a visitor sits in (WB-33, `web/README.md`, "The camera"), so the camera that faces the room is
the one wanted first.

**What done means.**

1. **The back camera first.** The first start of the camera in a visit asks for the camera that faces away from the
   visitor (`facingMode: { ideal: 'environment' }`), as a wish and not a demand: a device with one camera, or a laptop
   whose camera says nothing of where it faces, gives the camera it has, as today. No start fails that works today.
2. **A button to flip.** While the camera runs and the device has more than one camera (`enumerateDevices`, read after
   the camera has been allowed, since a browser tells little before), a button shows: "Flip camera". A press changes to
   the camera that faces the other way. With one camera the button does not show.
   - **Where it is.** With the picture's own buttons (`#stage-tools`, where `#compare` is), not beside `#camera`:
     `#camera` is inside the `#own` panel, which is closed on a phone while the camera runs. It shows only while the
     camera runs and there is another camera.
   - **When it shows.** `show()` is not asynchronous and `enumerateDevices` is: the button appears once the list is
     read, and only if the camera that asked is still the one on show (`state.clip === clip`). A `devicechange` reads the
     list again while the camera runs. The `devicechange` handler that unticks `#play-room` (AU-21) stays as it is.
   - **How the other camera is asked for.** Where the live track's `getSettings().facingMode` says which way it faces:
     `facingMode: { exact: <the other way> }`, with the same wish for the size as today. Where it says nothing (a
     laptop, Chromium's made-up camera): `deviceId: { exact: <the next video input's id> }`, round to the first after
     the last.
   - **One flip at a time.** A press while a flip is under way does nothing. A flip takes its turn as `startCamera`
     takes one (`pictureSeq`): if Stop, a chosen file or the test video comes while it waits, the camera it then gets
     is stopped at once and nothing of it shows.
   - The old camera's track is stopped before or as the new one starts: never two live video tracks at the end of a
     flip. A phone may refuse a second camera while the first is open: stop the first, then ask.
   - If the other camera cannot be started, the page goes back to the camera it had (asked for again, where the first
     was stopped before the second was asked for) and the note says so in one plain line of its own. `cameraWords`'
     line for a camera not found is wrong for a flip that was refused. If going back fails as well, the camera stops
     as `stopCamera` stops it, with a line that says why. The camera is not left off without a word. `#camera-note` is
     written again at every drawn frame (`showCameraNote`), so the line needs a field of the state, as
     `microphoneNote` is, and not a `textContent` set once.
   - While the old camera is stopped and the new one has not come, the picture keeps its last frame.
   - Which camera was last used is remembered for the visit: the next start of the camera in the same page asks for it,
     as a wish (`facingMode: { ideal: <side> }`, or `deviceId: { ideal: <id> }` where no side is known). It is held in a
     variable of the page and nowhere else: no `localStorage`, no `sessionStorage`, not `remember()`. Nothing about the
     camera is kept across visits.
3. **What a flip keeps.** The profile, the intensity, the version and the tune sliders stay. The wish is a swap in
   place, not a stop and a start. A flip through `show()` would start nearly everything again (`web/app.js`, lines
   1852 to 1905: `stopHearing()`, `releaseClip()` with the effects' session and FX-51's settle, `resetGuard()`, the
   3-second warm-up, both boxes unticked, and a new `CameraClip` whose clock starts at 0, so the come-up too). And the
   headphones' stream is timed from the camera's clock (lines 541 and 552), so a clock that starts again under a
   running stream parts sound from picture (`live-sound.test.mjs`, line 571, guards that).
   - **The swap.** The same `CameraClip` takes the new stream: `video.srcObject`, the `ended` listeners on the new
     tracks, and its `width`, `height` and `limit()` (`Clip` reads the size once, in its constructor). Its `started`
     and `presented`, `state.clip` and the microphone stay. `state.cameraTracks` is then the new video track and the
     microphone's, set by hand, so that `cameraState().tracks` is true. The old track's `ended` must not reach
     `stopCamera('The camera stopped.')`: a phone may end it by itself on a flip.
   - **Kept across a swap:** the come-up where it stands, the room's box and the headphones' box as they are, the
     settle, and the flash guard running as it was, not reset. [The guard counts what is drawn, whichever camera it
     came from.]
   - **Where the new camera's size is not the old one's** and the swap cannot be made safe for the draw (the effects'
     session and its targets are sized to the clip), the simple thing is acceptable for that case alone: a stop and a
     start, everything as at every start, and the README says so. Both cameras are asked for 1280 by 720, so this
     should be the rare case. Say in your last message which cases take which path, and why.
   - The microphone's rules stand either way: nothing of the microphone is played, kept or sent, and no microphone
     track or player runs that the page does not show as on.
4. **Keyboard and words.** The button is a plain `button`, reachable by the keyboard, with the words "Flip camera" and
   no `aria-pressed`: it is an act, not a state. Which camera is now in use is said in `#camera-note` (a status) after
   a flip, in plain words where the side is known ("the back camera", "the front camera"). It is hidden, not
   disabled, when there is nothing to flip to.
5. **Documents.** `web/README.md`, "The camera", says which camera is asked for first, what the button does, and what a
   flip keeps. `docs/TESTS.md` gets a row for the new test file. Nothing under `web/` loads from another site, and
   every URL stays relative. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.

**Checks** (browser tests, in a new file `web/tests/camera-flip.test.mjs` with a browser of its own, started with
`--use-fake-device-for-media-stream=device-count=2` and `--use-fake-ui-for-media-stream`: the reader ran it, and it
lists two video inputs with ids of their own, each of which gives a live track. A browser's flags cannot be changed
for one test of `camera.test.mjs`. Live tracks are counted from the streams a wrapper of `getUserMedia` in the test
page recorded, not from `cameraState().tracks`, which is the page's own list. The panel `#own` is closed at the start:
open it as the other camera tests do, `useOwn`).

1. The first start asks for the back camera: the constraints passed to `getUserMedia` hold `facingMode` with `ideal`
   `'environment'` (read by wrapping `getUserMedia` in the test page before the press), and the camera starts with
   Chromium's made-up camera, which has no facing (`getSettings().facingMode` is undefined, and a demand,
   `exact: 'environment'`, gives `OverconstrainedError`). Fails today.
2. With two cameras, the button shows while the camera runs, and a press ends with exactly one live video track, from
   the other camera (its `deviceId`), and the picture still draws (`draws`). A second press goes back. Fails today.
   - The made-up cameras tell no facing, so this runs the `deviceId` path only. The path a phone takes is checked
     apart: with `getSettings` of the tracks wrapped to say `facingMode: 'environment'`, a press asks `getUserMedia`
     for `facingMode` with `exact` `'user'`, and the other way round.
3. With one camera (the test page's `enumerateDevices` wrapped to list one video input) the button is hidden while the
   camera runs.
4. A flip that the browser refuses (the wrapped `getUserMedia` rejects for the other camera) leaves the first camera
   running, one live video track, and the note says why, and still says it a second later. Where going back is refused
   as well, the camera is stopped, no track is live, and a line says why.
5. After a flip, a stop and a start, the camera asked for is the side last used.
6. Item 3 is tested: after a flip with the room's box ticked, the box is still ticked, the microphone's track is live
   and `cameraState().tracks` lists the video and the audio; the come-up has not started again (the camera's
   `frameTime` goes on from where it was); and no microphone track and no player runs that the page does not show as
   on. A press during a flip does nothing, and Stop pressed during a flip leaves no live track.
7. Break check: make the flip leave the old track live (taken back after). Check 2 fails. Paste the failing line.
8. The camera's existing tests pass (`camera.test.mjs`, `hear-room.test.mjs`, `live-sound.test.mjs`, and
   `come-down.test.mjs` where it uses the camera), and the quick Python tests of CLAUDE.md, "Checks".
9. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run a failed job again. Two
   tests of `hear-room` and `live-sound` are known to fail on a busy runner and are being mended under HK-17: if your
   run fails in exactly those and nowhere else, say so and leave them.

**Not checked here, and to be said so.** No test runs on a phone. Whether a phone's browser gives the back camera for
`ideal: 'environment'`, and whether its flip works, is for the owner's phone to show.

**Bounds.** `web/lib/camera.js`, `web/app.js`, `web/index.html`, the page's style sheet, the tests and the two
documents. No profile and no effect changes. No personal details, session identifiers or model names in any file.
