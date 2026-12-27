# The page: the camera

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## The camera

WB-33. A replication of the room the visitor sits in, with no file.

- **The button.** "Camera" asks the browser for the camera's picture only (`getUserMedia` with `audio: false`). The
  microphone is asked for separately, only by the box below ("Hearing the room"), and is heard, never played, kept or sent.
  The live picture is drawn as a
  video is drawn (`lib/camera.js`, `CameraClip`, which has what the page uses of `Clip`): each frame the browser presents is
  read through a 2D canvas at the size picked beside the picture ("1280" unless changed) and drawn through one session, the
  guard and the effects. Its time is the seconds since the camera started, read when each frame is presented, and only rises.
  It cannot be paused or moved, so Play, the position slider and the time are hidden, and Space and Left and Right do nothing.
  The button then reads "Stop the camera". Stop ends every track of the camera (the browser's sign that the camera is on goes)
  and goes back to what was on show before: the picture, the chosen video (read again from its file) or the test video. A
  camera that stops by itself (unplugged) does the same, with a line that says so.
- **Which camera** (WB-54). The first start of the camera in a visit wishes for the camera that faces away from the visitor
  (`facingMode: { ideal: 'environment' }`, as a wish and not a demand): a phone gives its back camera, and a device with one
  camera, or a laptop whose camera says nothing of where it faces, gives the camera it has. A later start in the same visit
  wishes for the camera last used: its side where its track said one (`facingMode: { ideal: ... }`), else its id
  (`deviceId: { ideal: ... }`). Chromium's made-up cameras give the first camera for a wished-for id, so on such a device the
  wish may not be met. Which camera was last used is held in a variable of the page alone: nothing about the camera is kept
  across visits.
- **"Flip camera"** (WB-54). While the camera runs and the device lists more than one camera (`enumerateDevices`, read once
  the camera is allowed, and again at a `devicechange`), a button with the picture's own buttons (`#flip-camera`, beside
  "Hold to compare") changes to the other camera. With one camera it is hidden. Where the track says which way it faces the
  other way is demanded (`facingMode: { exact: ... }`); where it says nothing, the next camera in the list by its id
  (`deviceId: { exact: ... }`), round to the first after the last; both with the same wish for 1280 by 720. The old camera is
  stopped first (a phone may refuse a second camera while the first is open), then the other is asked for, and meanwhile the
  picture keeps its last frame. A press during a flip does nothing, and a stop, a chosen file or the test video during a flip
  wins: the camera the flip then gets is stopped at once. If the other camera cannot be started the page asks for the one it
  had again and the camera's note says so; if that fails too, the camera stops with a line that says why. After a flip the
  note says which camera is on: "the back camera" or "the front camera" where the track says, else "the other camera".
- **What a flip keeps.** A flip is a swap in place, not a stop and a start: the same `CameraClip` takes the new stream in the
  same `<video>` (`letGo` and `take`), with the same clock. The profile, the intensity, the version and the tune sliders stay;
  the come-up goes on where it stands; the room's box and the headphones' box stay as they are, with the microphone and the
  page's sounds running on (their stream is timed from the camera's clock, which does not start again); the effects' session
  and the settle (FX-51) go on; and the flash guard runs on, not reset. The one case that changes more is a camera of another
  size: the new size is read and the draw makes a new session at that size, as "Drawn at" does, so the effects' memory and the
  settle start again; the clock, the come-up, the guard, the microphone and the boxes are kept all the same.
- **What leaves the device.** Nothing, unless the visitor saves a picture and presses "Share the picture" (WB-72, [saving.md](saving.md), "Sharing"). The camera's picture goes into a `<video>` element that is not in the document, is read
  into the page's own canvases and is drawn on this device. Nothing is recorded unless the visitor presses Record, and nothing is
  sent: the page has no address to send it to (its Content-Security-Policy allows only its own files). A recording is up to ten
  seconds, kept in this page alone until the visitor closes it or opens another picture or video ("Ten seconds of the camera" below). The
  notice in About says so.
- **The come-up.** The camera has no length, so "Come up" takes its share of 60 seconds (12, 20 or 30), timed from when the
  camera started, and climbs once. The 60 is guessed. It has no end, so it has no come-down, and "Come down" is hidden (WB-38).
- **The flash guard.** It counts and softens the camera's frames exactly as a video's ([flashing.md](flashing.md), "The flash guard"): every frame
  drawn is counted (`Guard.finish`), compared with the camera's own worst window over the same second, and softened when the
  output flashes over the line and more than the input. The camera's first 3 seconds are drawn as they are, with a `d` of 0,
  while the guard counts them: the counter's window is full of the room's own flashing before any effect is drawn, and `#picture`
  carries `data-warm` (`counting`, then `done`). The worst window the room made in those seconds is kept (`cameraState().warm`).
  In those seconds the eyes are held open (`open` of `Session.frame`, 2026-12-06): a profile's blinks and the "Close your eyes"
  button do not put the field of closed eyes in place of the camera's frame.
  [The order asked for the input's worst window to be counted from the first 3 seconds. The guard's comparison is left as it is
  for a video, with the input's window of the same second, and not raised to the first seconds' worst: that would let the
  effects flash as much as a flicker the room made once at the start. The 3 seconds are guessed.]
- **Saving.** "Save picture" saves the frame on show. "Save video" is not offered for the camera itself, but for a recording of it.
- **Ten seconds of the camera** (WB-76). A round button on the picture (`#record`, where Play stands for a video) records the camera's
  own picture for ten seconds. It then opens as a video the visitor chose, in the same substance, strength and version, and plays; with
  reduced motion it waits for Play. The camera goes off as it opens. The film a save makes is drawn again from the recording, every
  frame, and is not what the screen showed.
  - **Plain meanwhile.** While it records the camera is drawn with no effect (`drawRecorded`), and the note under the picture says
    so. [A file of what is drawn holds only what the device drew in time, and drawing the effects took frames from the recorder too:
    the figures are in `docs/work-orders/WB-76-ten-seconds-of-the-camera.md`.]
  - **The recorder** (`Recording`, `lib/camera.js`) is given the camera's picture track alone, so there is no sound, whether the
    microphone's box is ticked or not. It makes H.264 in an MP4 where the browser can (as `avc3` before `avc1`: in Chromium a picture of a new shape breaks an `avc1` file, WB-77; Safari by its source takes `avc1` alone, and what a turn does to its file is not known), else a WebM, at 8 million bits a second
    (guessed), and one file.
  - **The button** shows while the camera runs, in a browser with `MediaRecorder` and what a save needs. "10 s" stands beside it
    where that fits, and on the page the two do not fade with the rest of the bar, so that they can be found. While it records it is a
    square with "4 of 10" beside it, or the number alone where that does not fit. "Flip camera" and "Close your eyes" are hidden, the `E`
    key does nothing, and neither the bar nor the full view's controls fade, so that one tap stops it.
  - **What ends it early**: a second press; "Stop the camera", or a camera that ends by itself; the page left (hidden), or the track
    muted; a picture that changes size, as when a phone is turned. What there is opens, if it is at least 1 second (guessed), and the
    note says why it ended. It opens once the page is shown, and one left in the moment it opens plays once
    the page is shown. The recorder's 20 seconds to give its file (guessed) are counted only while the page is shown. Under 1 second nothing is kept and the camera goes on, or goes, if it was
    stopped. A camera that goes on is drawn as after "Hold to compare", and a warm-up that was cut short starts again.
  - **After a change of size** the page moves the recording to its last frame before it shows it. One that breaks on the way is let go
    of, with the line "The camera could not be recorded."
  - **A file with no length** is moved to its far end once, so that the browser works its length out. With none after 5 seconds
    (guessed) it is let go of with the same line. It was seen with a made-up length only.
  - **What wins over it**: a file or a scene the visitor chooses, before the press or after it. Where one is still being read as the
    recording ends, the recording waits, the button is hidden and the note says so, and it opens only if that came to nothing. "Stop the camera"
    turns the camera and the microphone off at once then too. Substance, strength and version can be changed
    meanwhile, and the graphics can be lost, and it goes on. During a flip the button does nothing.
  - **When it goes.** The page lets go of it as something else comes on show. With the camera on again it is what "Stop the camera"
    goes back to, as any video is, until another picture, video, scene or recording is on show.
  - **Tests**: `tests/camera-record.test.mjs` (the recording, the button, the save) and `tests/camera-record-ends.test.mjs` (what ends it). Not tried: a phone, Safari, Firefox (`docs/reports/WB-76.md`).
- **Refused or missing.** One line says why (not allowed, no camera, or it could not be started) and nothing else changes: the
  picture on show stays, and nothing is drawn again.
- **Hearing the room** (AU-20). While the camera runs, a box shows under its note: "Let the picture hear the room". It is off
  at each start of the camera and is not remembered. Ticked, it makes an `AudioContext` in the press, before any wait, and
  then asks for the microphone alone, as a second `getUserMedia` call, with echo cancelling, noise suppression and gain
  control off, so that the room's level reaches the features as it is. The camera is not restarted (`lib/camera.js`,
  `Microphone`).
  - **Nothing is played.** The graph is the microphone's source, then an `AudioWorkletNode` of `lib/sound/listen-worklet.js`,
    then a `GainNode` whose gain is 0 and never changes, then the speakers. The worklet writes nothing to its output; the path
    through the gain of 0 keeps it pulled in a browser that might not pull it otherwise. The page's sound player is not
    attached for the camera. With no sound out, the microphone cannot hear the page, and no loudness guard is needed. The
    page's own sounds in headphones (below) add a second node to the speakers, a player with no input; the microphone's sound
    is still never played.
  - **What is heard.** The worklet mixes the channels and posts each 5 ms block's energies, in the four bands of the features
    (`BlockEnergies`, `lib/sound/live.js`). The page works out the six features from them live, from the past only
    (`LiveHearing`), with the differences from a clip's that `docs/PROFILES.md`, "Hearing the sound", gives, and an entry that
    shapes its feature (FX-56) is shaped one sample at a time (`Shaper`). The draw reads the latest sample (`heardNow`): the
    open view, the settled values and the closed list all follow the room. Unticked, and for every input but the camera, they
    read what they read before.
  - **What leaves the device.** Nothing. No sample of the sound is kept: only block energies and features, and of those the
    last 31 seconds. Nothing is recorded, saved or sent. While the box is ticked the camera's note adds: "The microphone's
    sound is heard on this device to move the picture. It is never played, kept or sent."
  - **How it stops.** Unticking, stopping the camera, choosing another input, and a microphone track that ends by itself
    (unplugged, or its permission taken back) each disconnect the nodes, close the context and end the track. A track that
    ended by itself also unticks the box, and the note says: "The microphone stopped, so the picture no longer hears the
    room." Ticking again starts afresh, with an empty history and a new first second.
  - **An iPhone's audio session** (AU-24). Where the browser has `navigator.audioSession`, its `type` is `play-and-record` from
    just before the microphone's `AudioContext` is made until the microphone stops, by any of those ways, and then `playback`
    (`lib/sound/audio-session.js`). Not tried on a phone.
  - **Refused or missing.** The box unticks, the camera runs on, and the note says why, as for the camera: for example "The
    microphone was not allowed, so the picture does not hear the room."
  - **The flash guard** counts the frames the room's sound moves as it counts every camera frame. Intensity 0 is the
    camera's frame unchanged, heard or not.
  - **For the tests**, `cameraState()` lists the microphone's track after the camera's (`{ kind: 'audio', state }`), kept with
    the state `'ended'` after it ends until the box is ticked again or the next camera starts; `heard` gives the latest sample
    of each feature, the latest block's energy of the whole sound (`energy`) and the samples worked out (`samples`), or null
    while the box is unticked; and `listening` gives the microphone's `AudioContext`'s state, or null.
- **The page's sounds in headphones** (AU-21). While "Let the picture hear the room" is ticked, a second box shows: "Play
  the page's sounds in headphones", with one line under it: "Only with headphones on. Through speakers the microphone would
  hear them." Ticking it is the visitor's statement that they wear headphones; nothing plays without it. It is unticked at the
  start, when the room's box is unticked, when the camera stops and when the device's audio devices change (`devicechange`):
  the sound then stops at once. The room's own sound is not played (that waits for AU-21b, after a measurement on a real
  device): played back it can howl through speakers.
  - **What plays.** The made sounds of the profile's `sound` list only: `knocks`, `heartbeat`, `tinnitus`, `static` and the
    voices of `auditory-hallucination`, each as it makes its sound in a clip, summed, in two channels. The others
    (`auditory-suppression`, `auditory-distortion`, `auditory-enhancement`, `orbit`, `pulse` and
    `auditory-misinterpretation`) change a clip's own sound, and there is no clip here: they are left out. A profile with none
    of the five plays nothing, and the line under the box then says "This profile makes no sound of its own". Each takes the
    seed a clip gives it, `versionSeed(version, place, name)` with `place` its index in the whole `sound` list (in the
    deliriant draft: knocks 2, heartbeat 4, tinnitus 5, the voices 6, static 8). Its values are the profile's at the camera's
    intensity, through the camera's course (its come-up, `courseHeard`), with the sound sliders, the version, `comeup` and
    `comedown` as a clip's sound takes them; the page's sound box turns it off as it turns a clip's off. `settle`'s swell does
    not apply to it. The values are worked out at control points 0.01 seconds apart, as a clip's, open-ended
    (`StreamValues`, `lib/sound/render.js`).
  - **How loud.** Each sound takes its level from the room as the microphone hears it, from the past only: `knocks` and
    `heartbeat` from its largest sample over the 3 seconds before (as `clipPeak`), the voices, `static` and `tinnitus` from its
    level over the 3 seconds before (as `clipLevel`), each over its floor. `tinnitus` holds its whine and crackle to half of the
    held cap as heard so far. [The order asked for the held cap of the sample's block, which is known only 80 blocks later;
    the cap heard so far is never over it.] Sound that leaks from headphones into the microphone raises the made sounds'
    levels, and only the top of the guard below bounds that.
  - **The guard on a stream** (`StreamGuard`, `lib/sound/stream.js`). The caps of block j are the guard's own (`caps` of
    `lib/sound/guard.js`) of the room's blocks 0 to j + 80, with 8 seconds of silence before the start, raised to the floors
    and lowered to a top: a level of -20 dB of full scale, a sample of -6 dB and a high band of -32 dB (guessed). They only grow,
    and go back to the floors at each tick of the box. The level, peak and tone gains are worked out from the made sound with
    the guard's rules and 80 blocks of look-ahead; the gain played is the smallest of the three, ramped from block to block as
    `applyGains` ramps. The tone gain holds each 0.4-second window of the high band 0.1 dB under the held cap (guessed), so
    that the 8-second window, a mean of 20 of them, follows. A gain reads, for a window ending at block k, the caps of block
    k or before, so that what is played up to any block is at or under that block's caps. A block is played once the 82
    blocks after it are made: the made sound answers the room and the sliders about 0.41 seconds late. The clip's last step,
    one constant over the whole clip, has no place in a stream and is left out.
  - **The start and intensity 0.** After a tick the first second is heard only; then the made sound fades in over 2 seconds
    (guessed). After the guard a played sample is 0 where the intensity at its moment is 0 or the sound box is off. What the
    player already holds is not heard either: when the intensity set reaches 0 or the sound box goes off, the page tells the
    player at once (and the worker tells it too), and it drops what it holds with a fade of 5 ms (guessed) and drops what
    comes until the sound opens again. Measured in Chromium by the audio clock: silent 17 ms after the slider reached 0 and
    23 ms after the box went off.
  - **What is not a number.** A room's measure or a made sample that is not a number, or beyond 10**9 either way, becomes
    silence before the guard measures it, as the guard's own first step.
  - **Falling behind.** The listener stamps each message with its clock. When the worker reads one more than 1 second after
    it was sent (guessed), the made sound has fallen behind the room: the stream is dropped and the player flushed, the
    messages more than 0.1 seconds old (guessed) are dropped unheard, and the first fresh one starts a fresh stream, its caps
    at the floors and the fade-in again, as a profile change does (`StreamFeeder`, `lib/sound/stream.js`). The fresh stream's
    course carries on at the camera's own time: its `offset` is raised by the seconds of the room heard before its first
    block, so the come-up is not played again.
  - **Known limits.** (a) The delay is bounded, but not at 1 second: the player's ring holds up to 2 seconds that the worker
    never sees, so stalls under 1 second each can leave about 2.4 seconds of delay that is not recovered. (b) A slider moved
    while the box's start still waits (for the microphone, the player's module or the worker's loading) is lost until the
    next change. (c) If the worker never says it is ready, nothing plays and the box stays ticked. (d) A phrase of the
    voices taken ahead keeps the values read when it was taken (above).
  - **Where it is made.** The listener's worklet posts, for each 5 ms block and by channel, the whole energy, the energies of
    the guard's high band and its weight, and the largest sample (`RoomBlocks`, `lib/sound/live.js`), to a worker of its own
    (`lib/sound/stream-worker.js`) over a `MessageChannel`. The worker makes each block's sound (each effect's `maker`, the
    sound cut in place, which a clip's `apply` calls once over the whole clip) and sends what can be played to a second
    worklet node with no input (`lib/sound/play-worklet.js`), which plays it from a ring; an empty ring is silence. It starts
    once it holds 0.25 seconds (guessed), so that a block that takes long to make does not cut the sound. The voices'
    phrases are taken up to 1 second ahead and made a slice a block (HK-21, `ahead` in `lib/sound/auditory-hallucination.js`):
    each block does a phrase's work left divided by the blocks left before it is heard, and at least one whisper frame's
    work, so that each phrase is whole just in time and the samples are those of a phrase made whole. A phrase that starts
    within the next block is made whole in it, as at a stream's start. Until HK-21 a phrase was made whole in one block: 40 to
    180 ms in node here (a whisper's frames nearly all of it), 206.5 ms in Chromium's worker as a reviewer measured it, and
    685 to 845 ms on CI's runner. Measured in node here since (the deliriant draft at 1, 60 seconds of a quiet room): from the
    stream's second 1 on, the voices' most work in a block is 12.9 whisper frames, 4.1 ms at most, and the longest blocks are
    the other made sounds' (knocks about 20 ms). The listener is handed its port only once the worker has loaded, so that its
    loading is not taken for the made sound falling behind (below). A phrase made ahead keeps the values read when it was
    taken, so a slider moved
    meanwhile reaches the voices' next phrases, up to about a second later (a known limit, left as it is). The readings the voices are cut
    from are read by the page, as for a clip, and handed to the worker once a stream, which keeps them over a fresh start and
    a change of settings. [The order asked the worker to read them; the decoder they need, `OfflineAudioContext`, is not
    offered to a worker. Until HK-18 they were handed again at every change of settings, about 11 MB each time.]
  - **How it stops.** Unticking the box, the room's box or the camera, and a change of audio devices, stop the sound at once:
    the player's node is ended and disconnected, the worker ended, and what was made dropped. Nothing heard or made is kept.
  - **For the tests**, `cameraState().playing` gives the player's latest output level (`level`, its largest sample over
    about 20 ms), the seconds of the audio clock from the tick to its first sample that is not 0 (`first`, what a listener
    hears; since HK-18) and the seconds until the page's own thread heard of it (`firstSeen`, later where the page is busy),
    the most milliseconds the worker took to make a block (`longest`), the fresh starts after falling behind (`restarts`),
    the context's seconds when its output last fell silent (`quietFrom`, null while it sounds), the times the readings were
    handed to the worker (`readingsSent`) and each step of the start in seconds from the tick (`steps`: by the page's thread,
    and the worker's steps by its own clock, with `steps.clock` the audio clock's seconds at each, and the player's first chunk
    and first sample by the audio clock alone), or null before the box was ticked with this microphone; `contextTime` is the
    microphone's context's clock. Measured here (HK-18, the deliriant draft at 1): the first sample 1.73 to 1.76 seconds after
    the tick at rest and 1.77 to 2.46 under load, nearly all of it the designed wait (the first second heard only, the
    release 82 blocks on, the player's 0.25 seconds).
- **The buttons on the picture, on a phone.** Below 480 pixels wide, "Hold to compare" and "Full screen" are icons 40 by 40
  pixels, with their words in `aria-label` and `title`. While a video or the camera plays (`#stage` carries `data-playing`) they
  fade to 0.3, and come back to full on a touch on the picture (for 2.5 seconds, `data-active`, as in full screen), on a pointer
  over the picture and on keyboard focus. At 390 by 844 they cover 4.4 percent of a 16 by 9 picture 358 pixels wide (measured with the fake camera), and before this order the two words-buttons covered about a quarter of it (the orchestrator's screenshot).

**Tests** (`tests/camera.test.mjs`, with Chromium's fake camera, `--use-fake-device-for-media-stream`): the camera is drawn,
its first seconds byte for byte the frame read from it, then through `ketamine-draft` at 0.6, which changes it; the guard's
counter takes in every frame drawn; intensity 0 gives the frame read from the camera byte for byte; "Save picture" saves; the
picture only is asked for; Stop ends the track and draws the picture from before as it was; a refused camera leaves the canvas
and the draw count as they were, with one line; at 390 by 844 the buttons are at least 40 by 40, cover under 8 percent of the
picture, and fade while the camera and the test video play and not while paused. Break checks: drawing the camera at an
intensity other than the one set fails the intensity 0 check; drawing the warm-up with the guard's `d` fails the warm-up check.
