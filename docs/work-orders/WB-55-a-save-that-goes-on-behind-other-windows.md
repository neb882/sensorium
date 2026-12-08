# WB-55: a save that goes on behind other windows, its frames decoded from the file

> **Status 2026-12-08:** written by the main session; not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page. One round, a second if its checks need one. A report: `docs/reports/WB-55.md`.

**Branch:** `wb-55`, from the commit this order is on.

## Why

The owner's report of 2026-12-08: "it seems like the chrome tab has to be active or the video stops rendering during
saving". HK-16 made a save wait while the tab is hidden and go on when it is shown (`web/lib/save-video.js`, `TabWait`).
It does not let a save go on in the background. HK-16's builder also saw a window that was covered but still called itself
visible stop giving frames (`docs/LOG.md`, 2026-12-08, the HK-16 line), and nothing is built for that case.

The cause is how a save reads its frames. `VideoFrames` (`save-video.js:415`) plays a `<video>` of the chosen file and moves
it, and takes each frame the browser presents (`requestVideoFrameCallback`). A browser presents nothing to a hidden or covered
page. The same way of reading has cost six orders, each mending one way in which a played video gives a frame late, twice or
not at all: HK-06, HK-12, HK-13, HK-14, HK-15 and HK-19.

The browser can decode a file's video without playing it: `VideoDecoder` (WebCodecs) takes the file's compressed frames and
gives every frame, each with its own time, in a hidden page as in a shown one. It needs the compressed frames, which a small
reader of the file's container can list. The page already encodes with WebCodecs (`VideoEncoder` in `drawAll`).

## What to do

1. **A reader of the container** (`web/lib/demux.js`, or one file per container beside it). For a `File` it gives the first
   video track's codec string as `VideoDecoder` takes it, its decoder description (`avcC`, `hvcC`, `vpcC`, `av1C` or
   Matroska's `CodecPrivate`), its coded and display size, its rotation, and its compressed frames in decode order, each with
   its presentation time, duration, key flag and place in the file. It reads:
   - MP4 and MOV (ISO BMFF, the boxes `moov`, `trak`, `tkhd` with its matrix, `mdhd`, `stsd`, `stts`, `ctts`, `stss`, `stsc`,
     `stsz`, `stco` and `co64`, and the edit list `elst`). A fragmented MP4 (`moof`) may be refused.
   - WebM and Matroska (EBML: `Tracks`, `Cluster`, `SimpleBlock`, `BlockGroup`, with lacing refused).
   - Anything else, or a file it cannot make sense of: it says so, and the save uses today's way.

   The reader is our own code, small, with no library. The frames' bytes are read from the `File` by slices, not the whole
   file at once: phone videos can be large.
2. **Frames decoded for the save** (`save-video.js`). A frame reader beside `VideoFrames` and `TestFrames`, with the same
   `open`, `next` and `close`. It feeds `VideoDecoder` from the list, a little ahead and no more (its `decodeQueueSize`), and
   gives each frame in presentation order. It draws each frame at the save's width and height with the colour handling of
   `grab`, upright as the page shows the same file, and closes it.
   - `saveVideo` takes this reader where the container is read and `VideoDecoder.isConfigSupported` accepts the track, and
     today's `VideoFrames` otherwise, unchanged. The result says which (`reader: 'decoded'` or `'played'`).
   - A frame's time is the time the played way gives the same frame (the edit list applied), so that rise, fall, a course
     and the sound line up as today.
   - The decoded reader neither waits while the page is hidden nor waits on `requestAnimationFrame` or on a timer for each
     frame. A hidden page's timers fire about once a second. Where the page needs a turn between frames (Stop and the
     progress must still be seen), take it by a means a hidden page does not slow, such as a `MessageChannel`'s message.
   - Read the rest of `drawAll` and `saveVideo` for anything else that waits on a shown page (the sound's encode, the flash
     count, the progress), and say what you found.
3. **The page's words.** A save by the decoded reader says nothing new while it runs. While the page is hidden it does not
   say it is waiting. HK-16's words stay for the played reader.

Out of scope: the live preview and the camera, which still play a `<video>`; the Python; the sound's reading.

## Checks

Name what each test proves in `docs/TESTS.md`. Where a check says "breaks", take the code back, run the test, paste the
failing line, and restore.

1. **The reader against ffprobe** (a node test, no browser). For clips that ffmpeg makes in the test, the list of frames
   (time, duration, key flag, size) equals `ffprobe -show_packets`'s for that track. The clips: MP4 with H.264 and B-frames,
   MP4 with VP9, MOV, WebM with VP8 and with VP9, MKV, an MP4 with an edit list, an MP4 with a rotation of 90, and a clip
   whose frames are not evenly spaced. Each codec string is checked against its track. Breaks: `ctts` not applied.
2. **The same save either way** (browser). The 48-frame disc clip that `save-video.test.mjs` uses, and an MP4 of it, saved
   with each reader: the decoded save has all 48 frames, each its own at its own time, by the checks the played saves are
   held to, and equals the played save of the same file frame by frame within the levels those checks allow.
3. **Frames in order.** A clip with B-frames saved by the decoded reader has its frames in time order, each its own.
   Breaks: the frames given in decode order.
4. **Behind other windows** (browser). A decoded save started and then the page made hidden, as `save-hidden.test.mjs` fakes
   it, and with the page's `setTimeout` and `requestAnimationFrame` slowed to once a second, as a hidden page's are: the
   save goes on and ends with all its frames, in no more than twice the time of the same save shown, and says nothing of
   waiting. Breaks: the decoded reader waiting while hidden; a timer taken for each frame.
5. **Upright.** The MP4 with a rotation of 90: its decoded save's frames are upright, as the page draws the same file.
   Breaks: the rotation left out.
6. **The way back.** A file the reader refuses (a fragmented MP4, or a container it does not read) and a track
   `VideoDecoder` refuses are saved by the played reader, whole, and the result says `'played'`.
7. **What the test browser decodes.** Say which codecs the test Chromium's `VideoDecoder` takes. A codec it does not take is
   held by check 1 alone. Say so in the report and in `web/README.md`.
8. The tests of `save-video.test.mjs`, `save-hidden.test.mjs` and every other file that saves still pass. The quick Python
   tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run
   a failed job again.

## Bounds

`web/lib/save-video.js`, new files under `web/lib/` for the reader, `web/app.js` only for the save's words, new test files
under `web/tests/` and the save's existing test files, `web/README.md` (the save's section), `docs/TESTS.md` (the rows of
the files changed or added), and the report. Everything under `web/` keeps to CLAUDE.md's rule: relative addresses, no build
step, no script from another site. The clips are made by ffmpeg in the tests, synthetic and with no people. No personal
details, session identifiers or model names in any file. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to
the main session.

If the reader or the decoder cannot give the same frames at the same times as the played way for a kind of file, stop and
report it for that kind rather than bend the checks: the played reader stays for it.
