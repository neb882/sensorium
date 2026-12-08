# WB-54: the camera that faces the room, and a button to flip it

> **Status 2026-12-08:** written by the main session after the owner's question; not read by a reader yet, not started.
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
   the camera has been allowed, since a browser tells little before), a button shows beside the camera's button: "Flip
   camera". A press changes to the camera that faces the other way. With one camera the button does not show.
   - The old camera's track is stopped before or as the new one starts: never two live video tracks at the end of a
     flip. A phone may refuse a second camera while the first is open: stop the first, then ask.
   - If the other camera cannot be started, the page goes back to the camera it had and the note says so in one plain
     line. The camera is not left off without a word.
   - Which way the camera faces is remembered for the visit (the next start of the camera in the same page takes the
     side last used). It is not kept across visits: nothing about the camera is stored.
   - Where the browser gives no `facingMode` for the tracks, flip to the next camera of the list instead (by
     `deviceId`), and round to the first after the last.
3. **What a flip keeps.** The profile, the intensity, the version and the tune sliders stay. Say in your last message
   what happens to the camera's course (its come-up), the flash guard's first seconds, "Let the picture hear the room"
   and "Play the page's sounds in headphones" across a flip, and why. The wish: a flip does not untick the room's box
   and does not start the come-up again, if that is cheap and safe; where it is not, the simple thing (a flip is a stop
   and a start, the boxes unticked as at every start) is acceptable if the note or the README says so. The microphone's
   rules stand either way: nothing of the microphone is played, kept or sent, and the headphones box never stays ticked
   across a change the visitor did not ask for.
4. **Keyboard and words.** The button is a real `button`, reachable by the keyboard, with its state told to a screen
   reader as the page's other buttons tell theirs. Its words are plain. It is hidden, not disabled, when there is
   nothing to flip to.
5. **Documents.** `web/README.md`, "The camera", says which camera is asked for first, what the button does, and what a
   flip keeps. `docs/TESTS.md` gets the row or the words for the new tests. Nothing under `web/` loads from another
   site, and every URL stays relative.

**Checks** (browser tests, in `web/tests/camera.test.mjs` or a new file beside it).

1. The first start asks for the back camera: the constraints passed to `getUserMedia` hold `facingMode` with `ideal`
   `'environment'` (read by wrapping `getUserMedia` in the test page before the press), and the camera starts with
   Chromium's made-up camera, which has no facing. Fails today.
2. With two cameras (the test page's `enumerateDevices` and `getUserMedia` wrapped so that two video inputs are listed,
   each giving a made-up stream; say how you made the second), the button shows while the camera runs, and a press ends
   with exactly one live video track, from the other camera, and the picture still draws (`draws`). A second press goes
   back. Fails today.
3. With one camera the button is hidden while the camera runs.
4. A flip that the browser refuses (the wrapped `getUserMedia` rejects for the other camera) leaves the first camera
   running, one live video track, and the note says why.
5. After a flip, a stop and a start, the camera asked for is the side last used.
6. What you chose for item 3 is tested as you wrote it: the boxes' state after a flip, and that no microphone track
   and no player is left running that the page does not show as on.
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
