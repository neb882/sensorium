# WB-72, round 2: what two reviewers found

The branch was read from two sides, the files it writes and the page round them, and each fault was made to happen a second time by a checker. The MP4 itself is right: MP4Box, MediaInfo, ffprobe, ffmpeg and Chromium read it without complaint, and the sound stays with the picture over 65 seconds. No blocker was found. Mend these, all of them.

`round-2-page.diff` holds the mends of 5, 6 and 7 as a checker tried them on `f27edc0`. `round-2-tests.mjs` holds six checks for 8. Take what is good, and take the whole folder out in your last commit.

## Faults

1. **The test of a file cut at a third fails by chance** (`web/tests/mp4.test.mjs`, `decoded`): 7 of 10 and 7 of 25 runs on a busy machine. ffmpeg's threaded decoder drops one or two whole pictures before the cut, and its complaint can land inside the line the sums are read from. Mend both: `-threads 1` before `-i` (20 of 20 passed), and the sums read from standard output (`-f framemd5 -` with `-fps_mode passthrough -enc_time_base -1`, times being pts times the header's time base; 40 of 40 passed). Run it 30 times with the machine loaded.
2. **An H.264 encoder that says yes and then fails ends the save in words.** No stand-in is needed: a 320 by 240 PNG whose every pixel is fully on or off in red, green and blue, saved as a photo, gives "Cannot call 'encode' on a closed codec..". As a WebM the same photo is saved. Give an error of the H.264 encoder a kind of its own, start the save again as a WebM at the first size with Opus, and let the words of `WEBM_INSTEAD` tell it. Prefer the encoder's own error over the exception from `encode`. Tried with a failure at configure, at frame 20 and at frame 600: a whole WebM with its sound each time.
3. **An AAC encoder that says yes and then fails gives a silent MP4** and says "this browser cannot encode sound", with Opus standing by. Encode a tenth of a second of silence before MP4 is decided, with the clip's channels and rate, and make a WebM where that fails. Where AAC fails later than that, the words must be true: the sound could not be put into the MP4, and a WebM keeps it.
4. **Stop no longer ends a save at once.** The whole sound is now read before the first frame, and nothing in that wait hears Stop: 2.8 to 5.3 seconds on a clip of 25 minutes, against 5 to 21 ms before this branch. Race the read against the signal. A WebM has no need of the sound first: let it read at the end, as before. Let Stop end the three waits on an encoder too (a full queue, the picture's flush, the sound's flush): with an encoder that stops answering, Stop did nothing.
5. **"Share the picture" that is refused says so below the screen,** at 390 by 844, 844 by 390 and 1440 by 900, so the button seems to do nothing. The line also stays after a later press is taken. Bring `#message` into view and clear it at the next press. The test must hold that the line is on the screen at 390 by 844.
6. **A photo that was never played, with the box unticked, opens on closing eyes.** On a device that asks for reduced motion the first frame is 120 levels from the picture on show with the DMT draft, 78 with psilocybin's and 58 with LSD's. Hold the first blink open, as `draw` and `photoFrame` do for a fresh photo (3 to 9 levels after the mend). The test needs a profile with `blinks` and no `first`.
7. **"Share the picture" hands over an old picture** after the intensity, an effect's slider, the size, the kind of file or "the original beside it" has changed. Take the button away when any of them changes, and at **Reset** and a change of the flashing choice too, which the tried mend leaves out. A picture still being made when one of them changes is not offered.
8. **Six promises have no test.** `round-2-tests.mjs` has one for each, and all six fail where the promise is broken. Name them as the file names its others. Where one waits a fixed time before it says "nothing came", make it wait on the thing itself if there is one.

## Smaller, in the same round

- The writer's tests notice none of these breaks: the sound track's volume at 0, `avcC` without the four bytes of a High profile, `mdat`'s length one byte long, the tracks not laid in turns, a sound edit longer than the movie. Assert on the bytes.
- Every distinct SPS and PPS of the first key frame goes into `avcC`, not only the first of each.
- The words for a photo's video that is held back leave out "more than the video itself does".
- A refused picture is told it can still be downloaded, though it has been. Say that it was saved and is with the downloads.
- The panel's note speaks of sharing only where the page can share.
- `docs/page/saving.md`: "Close your eyes" is not in a saved file. `docs/page/layout.md:47`: nothing leaves the device unless it is shared.

## Settled

- LSD's unticked first frame at 0.36 of the way, against the third the order asks for, is accepted.
- "It stays on your device." under "Use your own" stays: it is said of the file a visitor chooses.
- The size list may offer 1920 for a photo whose video comes out smaller, since the words tell the size.
- `still-clip`, "Auto counts a slow save as nothing", is not yours.

## Done when

Each mend has a test that failed before it, tried by breaking it once. `mp4` passes 30 runs of 30 on a loaded machine, and the count is in the report. The touched files pass with `CHROMIUM_HEADLESS_SHELL=playwright`, and so do `save-video`, `save-hidden`, `save-panel`, `save-decoded`, `demux`, `still-clip`, `places`, `camera`, `ui`, `version` and the quick Python tests. Any new seconds are in `tools/ci_seconds.json`. The report has a short part for this round. CI is read on your head.
