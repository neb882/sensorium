# WB-55: a save that goes on behind other windows, its frames decoded from the file

> **Status 2026-12-08:** written by the main session; read by a reader (ten findings, written in, with what it measured in this container's Chromium 158 and ffmpeg 6.1.1); a builder started on `wb-55` at 15:37; built (`docs/reports/WB-55.md`), CI passed on 411a52e (run 48109000776); a reviewer broke and tested it and found two faults that block it (the times moved with no edit list; a colour rule for untagged tracks that no test holds), a hang that Stop cannot end and no way back when the decoder gives too little; sent back for a second round at 17:30; the second round built (e6f657f, 09f7ad9; every test of the change passed on CI, run 48124301176, whose only failures were in `live-sound.test.mjs`, which the branch's base lacks HK-18 and HK-21 for) and merged into the session branch at 18:34 (d05a103); `main` after CI.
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
gives every frame with its own time, in a hidden page as in a shown one. It needs the compressed frames, which a small
reader of the file's container can list. The page already encodes with WebCodecs (`VideoEncoder` in `drawAll`).

What the reader measured here, which the steps below rest on:

- Chromium's `<video>` applies an MP4's edit list: an ffmpeg MP4 with B-frames presents 0.1, 0.2 and so on, as ffprobe's
  times do. With no edit list (`-use_editlist 0`) it shows the container's times unshifted.
- A decoded frame is not rotated. Chromium 158 takes `rotation` and `flip` in `VideoDecoder`'s config. The container's angle
  and WebCodecs' run opposite ways: an MP4 made with `-display_rotation 90` shows its coded top-left at the bottom-left in
  `<video>`, and WebCodecs' `rotation: 90` turns clockwise.
- Colour: for a file with no colour tags, a decoded frame says BT.709 while `<video>` draws a 160 by 120 or 320 by 180 clip as
  BT.601 (8 levels apart on average, 41 at most). At 1280 by 720 both use BT.709. A tagged file, or a decoder configured with
  the tags (`colorSpace`), gives the same pixels as `<video>`.
- This Chromium's `VideoDecoder` takes `avc1.42E01E`, `avc1.640028`, `avc3.640028`, `vp8`, `vp09.00.10.08` (and other `vp09`
  strings) and `av01.0.04M.08`. It refuses a bare `vp9`, `hvc1` and `hev1`. ffmpeg's VP9 WebM and the page's own VP8 and VP9
  saves (`web/lib/webm.js`) carry no `CodecPrivate`.

## What to do

1. **A reader of the container** (`web/lib/demux.js`, or one file per container beside it). For a `File` it gives the first
   video track's codec string as `VideoDecoder` takes it, its description (`avcC`, `hvcC`, `vpcC` or `av1C`, or Matroska's
   `CodecPrivate` where there is one), its coded size, its rotation and flip, its colour tags (`colr` of type `nclx`, or
   Matroska's `Colour`), and its compressed frames in decode order. Each frame has its decode and presentation time, its
   duration, its key flag, a mark where it lies before or after the edit (presented by no player), and its place in the file.
   The frames' bytes are read from the `File` by slices, not the whole file at once: phone videos can be large.
   - **MP4 and MOV** (ISO BMFF): `moov`, `mvhd` (the edit list's durations are in its timescale), `trak`, `tkhd` with its
     matrix, `mdhd`, `stsd`, `stts`, `ctts` (signed in version 1), `stss`, `stsc`, `stsz`, `stco` and `co64`, and `elst`.
     An edit list of one entry at rate 1 is applied. An empty edit (`media_time` -1), more than one entry, another rate or a
     fragmented MP4 (`moof`) is refused.
   - **WebM and Matroska** (EBML): `Tracks`, `Cluster`, `SimpleBlock` and `BlockGroup`. A Segment and Clusters of unknown size,
     as a `MediaRecorder` writes them with no `Cues` and no `DefaultDuration`, are walked to the file's end. Lacing is refused.
     A frame's duration is its `BlockDuration`, else the track's `DefaultDuration`, else the time to the next frame.
   - **The codec string.** H.264 from `avcC`'s bytes 1 to 3. AV1 from `av1C`. VP9 from `vpcC` where there is one, else from
     the first key frame's header (profile and bit depth) with level 10 (`vp09.PP.10.BB`). VP8 is `vp8`.
   - Anything else, or a file it cannot make sense of, is refused, and the save uses today's way.
   - The reader is our own code, small, with no library.
2. **A decoded reader for the save** (`save-video.js`), beside `VideoFrames` and `TestFrames`, with the same `open`, `next`
   and `close`.
   - It feeds `VideoDecoder` from the list, a little ahead and no more (its `decodeQueueSize`). It decodes the frames before
     and after the edit and drops their output, and gives the rest in presentation order.
   - The decoder is configured with the track's colour tags. A track with none gets the matrix `<video>` assumes for its size:
     BT.601 at 180 lines and BT.709 at 720, as measured above. Between them it was not measured: find Chromium's rule in its
     source or measure 480 and 576 lines, and say which. Check 3 holds it at the sizes you name.
   - The decoder is configured with the track's rotation as WebCodecs counts it, `(360 - angle) % 360`, and its flip. Each
     frame is drawn at the save's width and height, which are already the turned size (`web/app.js:2180`). A config whose
     rotation `isConfigSupported` does not echo back is refused.
   - A frame's time is the time `<video>` gives the same frame (its presentation time, the edit list applied), so that rise,
     fall, a course and the sound line up as today.
   - It neither waits while the page is hidden nor waits on `requestAnimationFrame` or a timer for each frame: a hidden page's
     timers fire about once a second. It does not use `grab`'s or `open`'s waits; a drawn `VideoFrame` never gives an empty
     picture. It takes a turn between frames, so that Stop and the progress are seen, by a `MessageChannel`'s message, which
     a hidden page does not slow.
3. **Which reader.** `saveVideo` takes a `reader` option: `'auto'` (the default), `'played'` or `'decoded'`.
   - `'auto'` takes the decoded reader where `VideoDecoder` and `EncodedVideoChunk` exist, the container is read, and
     `isConfigSupported` (in a try, as `chooseVideoCodec` has it at lines 260 and 261) accepts the track. Otherwise it takes
     today's `VideoFrames`, unchanged.
   - A decoder error, before or after frames were drawn, starts the save again from the start with the played reader.
   - The result says which reader made the file (`reader: 'decoded'` or `'played'`).
   - The existing tests that hold the played reader's ways (HK-06 and HK-12 to HK-19 in `save-video.test.mjs`, and the other
     files that save, whose checks depend on played behaviour) pass `reader: 'played'`. A test that saves through the button
     and holds the played reader's ways removes `window.VideoDecoder` with an init script, which also stands for a browser with
     no decoder. `tools/page_clip.mjs` takes `'auto'`: say so in the report.
4. **The page's words.** A decoded save says nothing new while it runs, and never that it waits while the page is hidden.
   The note under Save (`web/index.html:109`, `#save-video-note`, "Keep this tab in front while a video saves: the save
   waits while it is not.") says, in a sentence, that a save goes on behind other windows where the browser can decode the
   file, and waits while the tab is hidden where it cannot. `web/README.md` says that a real hidden or covered tab has not
   been tried, as HK-16's known limit does.

Out of scope: the live preview and the camera, which still play a `<video>`; the Python; the sound's reading; HEVC.

## Checks

Name what each test proves in `docs/TESTS.md`. Where a check says "breaks", take the code back, run the test, paste the
failing line, and restore. The 48-frame disc clip shows its 24 frames twice, so "each its own" means each frame nearer its
own render than its neighbours', as the existing tests hold it.

1. **The reader against ffprobe** (a node test, no browser). For clips ffmpeg makes in the test, the frames' times, key flags
   and sizes equal `ffprobe -show_packets`'s for the track (a packet flagged `D` is not a key frame), and so do the durations
   of the evenly spaced clips. The clips:
   - an MP4 with H.264 and B-frames (`-bf 2`), and an MOV of it;
   - an MP4 with VP9, and one with AV1 where CI's ffmpeg has an AV1 encoder;
   - a WebM with VP8 and one with VP9, and an MKV;
   - an MP4 cut with `-ss 0.35 -i long.mp4 -c copy`, whose edit list leaves frames before the cut;
   - an MP4 turned with `-display_rotation 90` before `-i`, with `-c copy` (`-metadata:s:v rotate=90` writes nothing in
     ffmpeg 6.1);
   - clips whose frames are 0.04 and 0.06 seconds apart in turn, from a 50 frames a second source with
     `-vf "select='eq(mod(n\,5)\,0)+eq(mod(n\,5)\,2)'" -fps_mode passthrough`, in an MP4 with H.264 and in a WebM. Their
     durations are held to the time to the next frame;
   - a fragmented MP4 (`-movflags frag_keyframe+empty_moov`), which is refused.

   Each codec string equals the one written into the test from the ffmpeg flags used (for example `-profile:v high -level
   3.1`), since ffprobe does not give it. Breaks: `ctts` not applied.
2. **The same save either way** (browser). The 48-frame disc clip that `save-video.test.mjs` uses (VP8, tagged), and a VP9
   MP4 of it, each saved with `reader: 'decoded'` and with `reader: 'played'`. The decoded save says `'decoded'`, has all 48
   frames, each its own at its own time, by the checks the played saves are held to, and is within 3 levels of the played
   save of the same file, frame by frame.
3. **Colour.** An untagged clip at 160 by 120 and at 1280 by 720, and a tagged one: the decoded and the played saves are within
   3 levels. Breaks: the decoder left without `colorSpace`.
4. **Frames in order and the edit.** The H.264 MP4 with B-frames and the cut MP4, saved decoded: the frames are in time order,
   each its own, the first at the time `<video>` shows first and none before it. Breaks: the frames given in decode order;
   the frames before the edit kept. If the test browser on CI does not decode H.264, say so in the report; do not skip the
   check quietly.
5. **Upright.** The MP4 turned by 90 (VP9, coded 160 by 80): the decoded save is 80 by 160, and the red block at the coded
   top-left is at the bottom-left, as `<video>` draws the same file. Breaks: the rotation left out; the angle not reversed.
6. **Behind other windows** (browser). A decoded save started and then the page made hidden as `save-hidden.test.mjs` fakes
   it, with the fake's init script also making `setTimeout` and `setInterval` wait at least 1000 ms while hidden (taken after
   the fake's own timers are captured) and leaving `MessageChannel` alone. The save goes on and ends with all its frames
   within 90 seconds, never says it waits, and prints how long it took hidden and shown. Breaks: the decoded reader waiting
   while hidden; a timer taken for each frame.
7. **The way back.** A fragmented MP4, a file of a container the reader does not read, a track that `isConfigSupported`
   refuses (an init script answering `{ supported: false }`), and a decoder that errors on its first frame (an init script
   that makes `decode` throw) are each saved whole by the played reader, and the result says `'played'`.
8. **What the test browser decodes.** A test prints which of the codec strings above the test Chromium's `VideoDecoder` takes
   at run time. Say what CI's printed and write it in `web/README.md`.
9. The tests of `save-video.test.mjs`, `save-hidden.test.mjs` and every other file that saves still pass. The quick Python
   tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and its head SHA. Never run
   a failed job again.

## Bounds

`web/lib/save-video.js`; new files under `web/lib/` for the reader; `web/app.js` only for the save's words; `web/index.html`
only for `#save-video-note`; new test files under `web/tests/` and the existing files that save (to pass `reader: 'played'`
or remove `window.VideoDecoder`, and the line of `save-hidden.test.mjs` that reads the note); `web/README.md` (the save's
section and the files table's row for the reader); `docs/TESTS.md` (the rows of the files changed or added); and the report.
Everything under `web/` keeps to CLAUDE.md's rule: relative addresses, no build step, no script from another site. The clips
are made by ffmpeg in the tests, synthetic and with no people. No personal details, session identifiers or model names in
any file. `docs/LOG.md`, `docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.

If the reader or the decoder cannot give the same frames, times and colours as the played way for a kind of file, refuse that
kind to the played reader and report it rather than bend a check.
