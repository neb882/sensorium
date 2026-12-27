# The page: saving

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Saving a video

"Save video" (`#save-video`, beside "Save picture" in the Save panel of the main row) shows while a video, a scene of the page's own or a chosen photo is on show (WB-27, WB-72). It makes a
file of the video drawn through what the page draws now: the profile or the single effect, the intensity and the sliders as
they are when the button is pressed. It is in `lib/save-video.js`. The file is an MP4, written by `lib/mp4.js`, or a WebM, written by
`lib/webm.js`: "The kind of file" below says which. A recording of the camera (WB-76, [camera.md](camera.md)) is saved as any chosen video is, and the
save says that it has no sound; Chromium's is an MP4 in fragments, which `lib/demux.js` reads (WB-77), so its frames are decoded (below) and its save goes on while the tab is hidden. (Tried with the page's own fake of a hidden tab. Whether it goes on when a phone is locked is not known.)

A line under the picture (`#preview-note`, 2026-12-08, at the owner's report that the preview falls far behind on their
device) says so to a visitor while a video or the test video is loaded: a playing video is drawn as fast as the device can
draw it and skips frames on a slow one, and "Save video" draws every frame. Where "Drawn at" is offered (not the test video)
it adds that a smaller size plays more smoothly, or, once Auto has stepped down (WB-51, [video.md](video.md), "Video"), the size the picture
is drawn at so that it keeps up and that "Save video" draws at the size its own panel gives. It is not shown for the camera or a picture, a chosen one included. `flash-notice-own.test.mjs`
and `camera.test.mjs` check where it shows.

- **Frames decoded from the file** (WB-55, `DecodedFrames`). Where the browser can, a chosen video's frames are decoded from
  the file by WebCodecs' `VideoDecoder`, with no `<video>`, so a save goes on while the tab is hidden or covered (the owner's
  report of 2026-12-08: the save stopped unless the tab was in front). `lib/demux.js`, our own reader with no library, lists the
  first video track's compressed frames: of an MP4 or MOV (`moov` and its sample tables; an edit list of one entry at rate 1 is
  applied as ffmpeg's reader, and so Chromium, applies it, the frames before and after the edit decoded and dropped; an empty
  edit, more entries or another rate is refused; for a file in fragments see below) and of a WebM or Matroska file (Segments and Clusters of
  unknown size walked to the end; laced frames refused). It gives the codec string (H.264 from `avcC`, AV1 from `av1C`, VP9
  from `vpcC` or else the first key frame's header at level 1.0, VP8), the coded size, the turn of the picture and its colour
  tags. Each frame's bytes are read by a slice of the file. The decoder is fed in decode order, at most 4 frames queued, and
  the frames come out in presentation order, each at the time `<video>` gives it; each is drawn at the save's size, turned as
  the file says (the container's angle counts anticlockwise and WebCodecs' clockwise, so the decoder is told `(360 - angle) %
  360`), and the decoder is told the file's colour tags. A browser whose `isConfigSupported` does not give the turn back does not
  know it. There the decoder is told nothing of it, and the save turns each frame itself as it draws it (`turnOf`, `drawTurned`).
  [Firefox 155 does not know it. Until 2026-12-26 every video whose file turns its picture, as a phone's upright one does, was
  played there: a turned clip of 25 frames took 75 seconds to save, and one of 30 frames at 30 a second was not done after 240.
  They take 0.3 seconds now.] A track that does not say its matrix has its colour chosen by
  looking, once a save, while the tab is in front (the save starts from a click; `pickColour`, round 2): the first frame inside
  the edit is decoded as BT.601 and as BT.709 and drawn beside the frame a `<video>` of the file shows at that time, at most
  180 lines high, and the nearer is taken where it is within 3 levels on average; where neither is, or the `<video>`'s frame
  is not had within 5 seconds, the save is played. [A rule by codec and height measured in Chromium 158 (`colourFor`, which
  now only orders the two tries) did not hold on CI's Chromium 153, which draws untagged VP9 and AV1 as BT.709 where 158 draws
  them as BT.601 (docs/reports/WB-55.md, round 2).] The look's decoder does the same: its waits end at once on Stop,
  and a flush of it that has not settled in 10 seconds ends the look with no second try, and the save is played (WB-57).
  The decoder's waits end at once on Stop,
  and 10 seconds with no output and no dequeue, a frame out at a time the file has not, or fewer frames out than the edit
  holds is a decoder failure, and the save starts again played (round 2). A turn between frames, so that "Stop" and the progress are seen, is a
  `MessageChannel`'s message, which a hidden page does not slow; no timer or animation frame is waited on. `saveVideo`'s
  `reader` is `'auto'` (the default: decoded where `VideoDecoder` and `EncodedVideoChunk` exist, the container is read and
  `isConfigSupported` takes the track, and played otherwise), `'played'` or `'decoded'`; the result's `reader`
  says which made the file (`'test'` for the test video). A decoder that fails, before or after frames were drawn, starts the
  save again from the start with the played reader. A picture mirrored or scaled by an MP4's track matrix, a Matroska
  projection, and HEVC are refused to the played reader. `demux.test.mjs` holds the reader to ffprobe, `save-decoded.test.mjs`
  holds a decoded save to the played save of the same file (frames, times, colour, the edit, the turn), the save's own turn to the
  browser's, and the way back, and `save-hidden.test.mjs` a decoded save that goes on while the page is hidden with its timers slowed. A known limit: a real
  hidden or covered tab has not been tried, only the page's own fake of one, as for HK-16 below. CI's test Chromium
  (153.0.8010.12, run 48102784711) and the builder's (158.0.8127.88) both decode `avc1.42E01E`, `avc1.640028`, `avc3.640028`,
  `vp8`, `vp09.00.10.08` and `av01.0.04M.08`, and refuse a bare `vp9`, `hvc1` and `hev1` (`save-decoded.test.mjs`, check 8).
- **An MP4 in fragments** (WB-77). Chromium records the camera into one: `moov` describes the track and lists no frame, and each `moof` after it
  lists the frames of one fragment. `lib/demux.js` reads the headers of the boxes and each `moof`, and no `mdat`. A frame's duration, size and
  flags are taken from its run, else from the fragment's track, else from the track's own defaults; its place from the
  file, from its fragment or from the end of the track before it; its time from the fragment's own (`tfdt`), else from the end of the fragment before. The frames
  of fragments stand at the times ffmpeg's reader, and so Chromium, gives them, which differ from a plain file's: an edit list's start is taken off and its
  length passed over, the first frame is not moved to 0, and with negative composition offsets every frame is shown later by the most negative one. Refused, and so
  played: frames both in `moov` and in fragments where an edit list or a negative offset moves them, an edit's length that leaves
  frames out, a frame that is not wholly in the file, a fragment for a time with no frames, fragments that go back in time, and more than 2,097,152 frames. [Before, the
  save played a recording. Chromium's made-up camera, on a sixth of a core, gives pairs of frames within 2 ms, and a played save
  can lose one of a pair, show one's picture in the other's place, or fail (docs/reports/WB-76.md, WB-77.md).] Two frames can
  stand at one time in the file: a recorder writes them so when two pictures come at once, and a WebM, which holds whole milliseconds, when
  they come within one. They are then taken as 12 microseconds apart (`stamped`), in the order the decoder gives them, and all are kept. A file whose every frame stands at one time still makes a film as long as the file says. [Until 2026-12-27 the
  decoder's answer named either of them, one was left out, and the save went back to playing.] Known limits. In a saved WebM two frames
  within a millisecond stand at one time. An MP4 of VP9 that Chromium's recorder writes says level 0, which the decoder refuses, so it is played.
  A picture or two of another shape at the end of a recording, as when a phone is turned, are drawn squeezed into the shape of the rest.
- **Each frame at its own time.** The save does not record the screen. Where the file is not decoded (above), for a chosen video
  it opens a second `<video>` of the same file, muted, and plays it; in the `requestVideoFrameCallback` that presents a frame it pauses at once, reads that frame and
  draws it, and only then plays on to the next. The video waits while a frame is drawn, so a slow card skips nothing. A frame
  presented as the video loads, before it plays, is taken first.

  The save goes back where the browser has skipped a frame, or may have. It does so where a count tells of it
  (`getVideoPlaybackQuality().droppedVideoFrames` rises, or `presentedFrames` steps by more than one). It also does so where a
  frame comes later than the last frame read by more than 1.5 times the smallest step between two frames read so far, or sooner
  than that step divided by 1.5 (both guessed), and for the second frame, with no step yet to judge by. Where the browser did not
  tell the save of the first frame, the save goes back from the first one it is told of to the start of the video. This check of
  the steps is for a skip that neither count tells of (HK-13: on CI's runner on 2026-12-07 a save ended "done" a frame short). A
  clip with uneven times sets it off where nothing was skipped, and going back then finds nothing between and costs time.

  To go back, the paused video is moved to just before the frame it reached, which shows the frame before it, and so on back to the
  last frame read. Each of these moves waits for the frame it asked for, for a second after the move has ended, and passes over any
  other (a frame of an earlier move can be presented late). One that shows nothing is made again from another frame, three times in
  all (`find`: on CI's runner a move back to a frame showed nothing). The frames found are then read in order and the video plays
  on. Each is reached in one of these ways, tried in this order, and after each the save looks at which frame is on show (`goBack`):

  1. The video is moved to 4 milliseconds after the frame's time (guessed), or to the middle of its span where that is sooner, once,
     and waited on for 0.1 seconds after the move has ended (guessed). Where this shows the frame, a frame hidden before it is
     unlikely, since Chrome would have shown the hidden one first.
  2. The video is played again from the last frame read, for a second at the most (`look`). It is played more slowly where the step
     is short, so that the step lasts 0.1 seconds, but never at less than a sixteenth of the speed, the slowest that Chrome takes.
     A frame that shows between the two is read in its turn. Where the browser counts a frame skipped in that play too, it is made
     once more, so slowly that the step lasts 0.4 seconds (guessed), with the same slowest speed. A step longer than that is
     played at the video's own speed both times. [With the processor slowed down 8 times 7 saves in 120 of one clip with uneven
     times lacked a frame, the longest of them 44 milliseconds long. With this second play none of 120 did.] This way comes first
     where the browser counts more frames dropped than the steps back found. [After a step of a second Chrome takes every frame
     for longer than it is, and the steps back pass over several. A clip made with two such steps could not be saved before
     2026-12-25: the save stood still for up to 42 seconds and ended in words after four minutes.]
  3. The same from 5 milliseconds before the frame, for a frame too short to be shown by that play.
  4. The video is moved to the middle of the frame's span, half way to the frame after it (`moveTargets`), three times with the whole
     second, for a slow browser. [On CI's runner a move to just after a frame's own time showed the frame before it, since a file keeps
     rounded times.]

  There are several ways because a move can show another frame than the one asked for. [HK-13: on a clip with uneven times Chrome
  showed after a move the first frame whose estimated end is past the time asked for, estimating a frame's length at about the mean
  step, so a frame after a short one was not shown by a move to the middle of its span.] A play that looks for a frame never ends the
  save, since there may be no such frame.

  A picture gone back for is then moved ahead by half the step before it, so that the save does not wait for all of it. This is done
  where that half is longer than 0.1 seconds. It is also done where it is longer than 0.04 seconds and the last two steps are as
  long as each other, within 2 milliseconds (all three guessed). [A video whose first step is short has every later step taken for
  a gap, so each of its pictures is gone back for. One of 6 pictures a second for 30 seconds, with a first step of 17
  milliseconds, took 35 seconds to save without the second rule, 28 of them waiting in plays. It takes 23, and took 19 before
  2026-12-25.] A slow video whose steps differ by more than those 2 milliseconds, with a step under two thirds of the others, is
  still waited out, and takes up to 2.5 times as long to save as it did before 2026-12-25. Every frame is kept. [Measured on
  2026-12-26 in Chromium with `VideoDecoder` taken away, on videos of 5 to 10 pictures a second. One of 7 a second, give or take 10
  milliseconds, 30 seconds long, took 50 seconds against 21. A canvas recorded by the browser, 20 seconds long, took 31 against 14.
  It is left so: a browser with a decoder plays few files.] The next frame can come before that place, or less than 0.1 seconds after it (less than four fifths of the half,
  where that is shorter). Frames may then have been passed over, and the video is played on from the picture instead.

  At its end the video is moved to its very end, so that a skipped last frame is read too (`lastFrame`, HK-12: a frame shown later
  than the save waits lost the last frame, with no error). That move waits for the whole second, so a played save stands still for
  a second at its end. The end is then played again where the last frame lasts longer than 1.5 times the smallest step or where
  the steps of the video are uneven. That takes a move and a play of a second at the most, and both once more where the browser
  counts a frame skipped in the play. It is done because a move to the very end can show the frame before the last. A video with
  even steps, whose last frame lasts as long as the others, is not played again. The end is looked at once more after each frame
  found there, until nothing later is shown, since the frame shown there first can be an earlier one than the last. [With the
  processor slowed down 8 times one save in 13 ended "done" without its last two frames. A test that shows the end late in this
  way gives the same.]

  A frame read while the video plays is read from a `VideoFrame` made from the video, whose time says which frame is on show; where
  it is not the frame the save was given, the picture is not used, and the paused video is moved back to the frame given, read
  there, and plays on from it (`read`; HK-14: a short frame can be read after the next one is on show, and the save then wrote the
  next frame's picture at the short frame's time). The time of a `VideoFrame` is taken only once it has been checked in the save,
  once, on the first frame read while the video is paused: the frame presented as the video loads, or, where that one was missed
  or told late, the first frame shown by a move. A `VideoFrame` made from the video there must have the time of the callback that
  presented the frame, within half a millisecond (`checkClock`). Where it has not, or no `VideoFrame` can be made, the frames of
  the whole save are drawn from the element, and the frame the save was told of last is taken for the one on show. A frame gone
  back for is read in the same way (`pictureOf`): its picture is used only where its own time is that frame's. A save that cannot
  have that picture ends in words, as below, and does not keep another frame's in its place. [HK-15: in Chrome the two times are
  equal to the microsecond. A browser whose times are right at the check and wrong later has not been met. Its save would end in
  words.]

  Two times that are the same at 0 prove little. The check is then made once more, on the next frame the save is told of. A
  `VideoFrame` whose time is still 0 there has a clock that stands still (`frozen`), and the save goes another way. It is told of
  a frame in play, moves the paused video to a quarter of a millisecond after that frame's time, reads the picture there and plays
  on. It takes no steps back. Where a count tells of a skip, or a step is unlike the smallest one, the video is played again from
  the last frame read, as in way 2 above. Way 3 is left out there. At the end it waits 0.1 seconds for a last frame told of late.
  Where there is room for one more frame it plays the end again, up to the very end. [Firefox 155 is such a browser. After a move
  it tells the save of the time moved to and not of the frame's. In play it tells of a frame while the one before it is still on
  show. A video is played there only where its `VideoDecoder` cannot take the file, where the page cannot read the container or
  find the file's colour, or where the picture is mirrored or scaled (above). With `VideoDecoder` taken away, 26 saves of 13 made clips of 1 to 30 pictures were whole on 2026-12-26, in 1 to 6
  seconds each. A clip of 300 frames at 30 a second took 30 seconds. The save before 2026-12-25 took 27 seconds there for 10
  frames at 10 a second and 72 for 25 at 25.] A short frame can be missing from such a save, and nothing says so. [Of 16 more made
  clips with uneven times 8 lacked 12 of 312 frames, which stood for 2 to 28 milliseconds. All their other pictures were right.
  The save before 2026-12-25 was tried on 6 of the 16 and was not done with any of them after 75 seconds.]

  A frame that the next one follows by less than the display can show
  (2 ms in the test) may be left out of a saved video; the frames either side keep their own times. [HK-15: the browser did not
  put such a frame on show in play, in 8 saves of 10 on 2026-12-07, so a person playing the input does not see it either. A
  known limit, the main session's decision.]

  A short picture can still be missing from a played save that ends "done". Among pictures a second apart it can be one that stands
  for up to about 80 milliseconds: 8 of 44 such saves lacked one on 2026-12-26, and 15 of 44 before the changes of 2026-12-25.
  Among pictures closer together it is mostly one that stands for about 20 milliseconds or less. [Of 176 clips made with uneven
  times 169 were saved to the end on 2026-12-25, and 33 of those saves lacked 40 of 4,254 frames. The next frame followed 38 of
  the 40 in 17 milliseconds or less. The save was changed after that. Of 100 more such clips, about a third of them on a browser
  made to tell of every frame late, all were saved to the end on 2026-12-26, and 5 of those saves lacked 7 of 1,787 frames. The
  next frame followed 6 of the 7 in 13 milliseconds or less, and the other in 20.]

  Only where a frame gone back for is never shown does the save start again from the first frame at half the speed, up to three times, and the message of a
  save that then gives up ends with what was not shown, where, and what the browser showed in its place ("What stopped it: ..."). [Until 2026-12-04 one skipped
  frame started the whole save again, and a fourth gave up with "The browser kept skipping frames of this video": the
  owner met that with a 30-second video through the DMT draft. The first fix took the first frame presented after a move
  and failed on CI's runner; why a frame was late there is not known.] [Until 2026-12-25 a move that showed another frame was
  waited on for a second and made three times, so the status line stood still for 3 seconds at each. The clips that
  the tests record in the browser have uneven times, new ones on every run. Of 2,176 such clips 13 stood still for more than a second before the third
  frame, the worst for 12 seconds, and some clips made with a first step of 1 to 9 milliseconds for 15 seconds or more, with
  no load on the machine. That is a possible cause of CI run 51771747381, where a test waited 15 seconds for the third frame. The clip of
  that run was not kept. Of 53 recorded clips of 1 second, 2 could not be saved at all, and the message said that the browser kept
  skipping frames.] The test video is made frame by frame, 240 frames at `i / 24`
  seconds.
- **A played save waits while the tab is hidden** (HK-16, `TabWait`). A decoded save (above) never waits. A browser calls neither `requestVideoFrameCallback` nor
  `requestAnimationFrame` for a hidden tab and slows its timers, and a save in a hidden tab stopped with an error, ended
  short, or crawled (the owner's report of 2026-12-08). Each step of a save that waits on the browser (the wait for the first
  frame, a move, a play to the next frame, a read of a frame not yet drawn, and the test video's turn between frames) runs
  while `document.hidden` is false. Where the page turns hidden, the step under way is called off at once: the save's video is
  paused and the step's timers cleared. Once the page is shown, the step is done again from the start with fresh timers, and a
  frame presented late from before is passed over as any late frame is. No wait counts hidden time, and no error is raised for
  it. While it waits the status line says "Saving waits while this tab is in the background. Come back to this tab and it goes
  on.", and then gives the progress back; "Stop" ends a waiting save as it ends any. It ends a step under way at once, and so do lost graphics, by the same signal
  (`whileShown`). [Until 2026-12-25 the step ran to its own end first: up to 15 seconds where a picture stood still or a move never ended.] The note under "Save video" says that a
  video saves behind other windows where the browser can decode it without playing it, and that the save waits while the tab
  is in the background where it cannot (WB-55). The waits (`WAITS`: 15 seconds with no frame, 1 second after a move, 0.1 after a move with another way after it, 1 second for a play that looks for a frame) can be set by a test only.
  `save-hidden.test.mjs` checks it with a page that fakes being hidden: it sets its own `document.hidden`, sends
  `visibilitychange` and holds back the page's two callbacks. A known limit: a real hidden tab does more than the test fakes.
  It slows timers and may pause a video by itself. The test proves the save's own waiting, not every browser's behaviour.
- **Drawn as the page draws.** Each frame goes through one `Session` for the whole save, with its own `mediaTime` as
  `seconds`, `index` counting from 0 and `repeat` false, so an effect with memory (tracers) carries it from frame to frame as
  `clip` does. It is drawn off-screen (`Session.frame(..., { show: false })`): the canvas is not touched, and the video on show
  is paused while the save runs.
- **Encoded.** WebCodecs' `VideoEncoder` at the video's size, a key frame every 2 seconds. An MP4 is H.264 ("The kind of file" below). A WebM
  has the first codec of three that the browser can encode at that size (`VIDEO_CODECS`, WB-37): AV1 held at quantizer 12, else VP9 held at quantizer 16
  (both with `bitrateMode: 'quantizer'`), else VP8 with a bit rate of half a bit for each pixel of each frame at 30 a second
  (at least 2 and at most 40 million a second), as before WB-37. Each frame keeps its own time. The page turns each frame into
  YUV itself (`toI420`): BT.601's matrix at limited range, which is what a player assumes of a video that says nothing, and
  the file says so in its Colour element. A fixed dither of about one level (1.15 from crest to trough since DR-18, 0.9 before; the same
  pattern on every frame, from a whole-number hash of the place) is added to the luma before it is rounded.
  [VP8 at its bit rate left smooth, dim surfaces in flat 8 by 8 patches with hard edges: its rate control spent a tenth of
  the bit rate asked and the detail under a level went (DR-05). On a dim wall through `deliriants-draft` at 0.05, frame 25,
  VP8 left 0.43 of the blocks flat, VP9 at 16 with the dither 0.15, and AV1 at 12 with the dither 0.02, at 1.5 times VP8's
  size (`docs/reports/WB-37.md`). With the lighter draft of DR-18 the dither of 0.9 left 0.052 for AV1, and 1.15 leaves 0.021
  (0.138 for VP9), at 1.07 times the bytes on a moving hillside (`docs/reports/DR-18.md`). On a busy clip AV1 at 12 came to 3 times VP8's size.] [The encoder's own conversion of RGBA wrote full
  range, which ffmpeg read as limited, 14 levels dark.] The file's frame rate is the frames over the time they span, taken as
  23.976, 24, 25, 29.97, 30, 48, 50, 59.94 or 60 when it is within 0.2 percent of one.
- **The sound.** The chosen file is read again with `decodeAudioData` at 48,000 a second, cut to the picture's length (the
  last frame's time plus one frame) and encoded as Opus, or as AAC for an MP4, with `AudioEncoder`, at most two channels; the encoder's own
  `OpusHead` goes into the file. It is in time with the picture. Where the profile changes the sound and its tick box is on
  ([sound.md](sound.md), "Sound"), it is the changed sound: the cut sound through the same modules as the sound that is heard, at 48,000 a
  second, written 0.25 dB down as the command line writes Opus (`LOSSY_MARGIN`), and the words when it is ready say so. A scene of the
  page's own has the sound of its place (`sceneSound`), which takes the same path (WB-72); its last 20 milliseconds fade to nothing.
  A worker of the save's own makes it (`lib/sound/save-worker.js`, which runs `soundToWrite` of `lib/sound/save-sound.js`; WB-73), so the page
  goes on meanwhile: on a clip of two minutes with the deliriants' sound the longest gap between two animation frames after the last frame fell from
  about 16 seconds to under 0.2 (`docs/reports/WB-73.md`). It is not the player's worker, which holds the track that is heard. It is ended with
  the save, however the save ends. Chromium lets a busy worker run on for up to 2 seconds after that, and the page does not wait for it. Where no worker can be made, or it ends in an error, the sound is made on the page's thread and
  the file is the same. No worker is made for a sound that goes in as it is without being read: more than two channels, or levelling unticked
  and nothing to change. `save-sound.test.mjs` holds all this.
  Otherwise it is the video's own sound, unchanged. Where the file has no sound the browser can read, or the browser
  cannot encode sound, the file has none and the words when it is ready say which. A sound that starts later than the picture
  is not kept in its place: `decodeAudioData` gives it from 0 (not handled yet).
- **The file.** A WebM is written in memory by `lib/webm.js` (an MP4: "The kind of file" below): the EBML header, then a Segment of a SeekHead, Info (milliseconds), Tracks
  (AV1, VP9 or VP8 with its size and colour, Opus with its pre-skip as `CodecDelay`), Clusters that start at each key frame and at least
  every 5 seconds, and Cues for the key frames. An AV1 track has the `av1C` record as its CodecPrivate, made from the
  sequence header of the first key frame, and its blocks lose their temporal delimiters, as Matroska's mapping of AV1 asks.
  The whole file is held in memory until it is offered.
- **Counted before it is offered.** The save is drawn without the flash guard's softening, and every frame's block luminance,
  of its input and of what was drawn, goes to a `FlashCounter` (`lib/flash.js`) at the frame's own second. The rule is the
  command line's: the clip breaks it when a quarter of a window flashes more than 3 times in a second and its worst window is
  higher than the input's, or when a quarter of all the blocks or more do, a larger share than the input's. A clip under the rule is offered as a
  link, "Download the video". A clip over it is offered in "Show as made" (FL-07), with a warning beside the link that it flashes and that flashing
  pictures can trigger seizures in people with photosensitive epilepsy. In "Reduce flashing" the page says the clip flashes and
  offers nothing; choosing "Show as made" then offers the file, and going back takes it away again.
- **"Close your eyes" is not in a saved video.** Only the profile's own blinks shut its eyes. It is in a saved picture.
- **Its progress and "Stop".** A progress bar and the frame and second reached show while it runs, straight under "Save picture" and
  "Save video" and above the choices and notes, so that they are on a phone's screen (WB-71). The download stands there too. "Stop" ends it at once, also while the sound is
  read or an encoder does not answer: nothing is offered and the page goes on as before. While the sound is made
  the line says "Making the sound." (WB-73), and it stays until the file is offered or the save ends. "Stop" ends the save at once there too. [Until
  2026-12-26 the sound was made on the page's thread, and "Stop" was not heard before it was done: 16 to 28 seconds on a clip of two
  minutes with the deliriants' sound, on a slow machine.] That is still so where the browser can make no worker (above). A new video, picture, profile or effect stops a save under way and lets go of a file
  made before.
- **What it needs.** WebCodecs' `VideoEncoder` able to encode H.264, AV1, VP9 or VP8 at the video's size, and `AudioEncoder` with AAC or Opus for the
  sound. Where the first is missing, pressing the button says the browser cannot save a video. The tests run in Chromium
  alone. Firefox 155 was tried by hand on 2026-12-26 on made clips, turned ones among them, with a software graphics driver. Safari
  and phones have not been tried.
- **How long it takes.** In the tests' Chromium, which draws WebGL in software, a frame of 1280 by 720 took 0.15 seconds
  through the first ketamine version and 0.06 seconds with every effect off (60 frames, on the shared four-core machine, 2026-12-02).
- **Tests.** `tests/save-video.test.mjs` (with `savetools.mjs`) makes a clip of the disc (2 seconds at 24 frames a second) in
  the test browser, saves it through the page and decodes the file with ffmpeg (the one on PATH, or Playwright's own): every frame is there, at 24 frames a second and 160 by 120, each within 3 levels on average of
  the page's own render of the frame as the page decodes it (about 1 level, measured). A clip with sound keeps it, as long as
  the input's within a frame. The made-up flashing effect over the limit is not offered with the box off and is offered with
  the warning when it is ticked; a video that flashes by itself through a profile that adds nothing is offered; a save stopped
  part way offers nothing and the page plays on. A dim, smooth wall (1280 by 720, made lossless by ffmpeg, `dimWall`) saved
  through `deliriants-draft` at 0.05 has at most 0.04 of frame 25's 8 by 8 blocks flat to within 0.6 of a level (`flatShare`,
  DR-05's measure; 0.025 measured, and 0.43 with VP8 before WB-37), is AV1 tagged BT.601 at limited range, and plays in the
  page. With AV1 refused the wall is saved as VP9 (0.15 flat), with VP9 refused too the disc is saved as VP8. These tests
  need an ffmpeg that decodes AV1: Playwright's own does not.

## The kind of file

A list in the Save panel, "Video" (`#save-format`), offers "MP4, for phones and chats", chosen at first, and "WebM" (WB-72). Many phones, chats
and older players do not show a WebM (read, not tried on one).

- **An MP4 is made only where the browser can make the whole of it.** It must encode H.264 at the size asked. Where there is sound to write
  it must encode AAC too, or be a browser that encodes no sound at all, whose file has none either way and says so. Otherwise the file is
  the WebM, and the words when it is ready end with why. The sound is read before the frames are drawn, since the choice hangs on it. A
  WebM reads its sound after the last frame.
- **An encoder can say that it can and then fail.** The browser tried does so with H.264 on a photo of pure noise. The save then starts again as
  a WebM. So it does where the encoder ends with no error and gave no picture at all (WB-73). A WebM's encoder that does so ends the save in words,
  "The browser's encoder gave no picture, so no file was made.", before any sound is made. [Until 2026-12-26 such a WebM was offered as ready, with
  its sound and no picture.] AAC is tried on a tenth of a second of silence before an MP4 is chosen, and where that fails the file is a WebM. Where AAC fails
  later, the MP4 has no sound, and the words say that a WebM keeps it.
- **What each browser makes** was read in their documents and sources on 2026-12-25, and only Chromium on Linux was tried: Chrome, Edge and
  Samsung Internet, and Safari from 26, an MP4; Safari 16.4 to 18 an MP4 without sound; Firefox, and Chromium on Linux, an MP4 where there
  is no sound and a WebM where there is.
- **Opus is not put in an MP4.** The players that refuse a WebM are the likeliest to refuse that too, and the file would play without a sound.
- **H.264** (`H264` of `lib/save-video.js`): High, then Main, then Baseline, at 0.3 bits for each pixel of each frame at 30 a second, at least 2
  and at most 40 million a second (guessed), 0.4 of that for "Smaller file". It takes even sizes only, so a chosen video of an odd size is
  made one pixel smaller, for an MP4 alone. **AAC** is asked for at 192,000 bits a second, 128,000 for one channel.
- **What it costs.** The browser tried holds H.264 at a bit rate and not at a quality. On the dim wall of WB-37 about a third of the blocks come
  out flat, where the WebM leaves 0.02 (`docs/reports/WB-72.md`), and more bits did not help. The squares can just be seen on a dark screen.
  So the WebM stays one choice away, and a line in the panel says what each is for.
- **The writer** (`lib/mp4.js`) is the page's own. The index stands before the frames and the file is not fragmented, so a player starts
  before it has read the whole file. Each picture keeps its own time, but the first, which is on show from 0. A chosen video's first
  frame often stands a few milliseconds in, and a gap there would need an edit that players may refuse. Pictures stored in another order
  than they are shown in are written so. An AAC encoder puts some samples before the sound and does not say how many: the file leaves
  out 2,048 (guessed), so the sound may stand up to 21 milliseconds early or 1 late.
- **Two things browsers give wrongly are not used.** Firefox writes a malformed `avcC` (bugzilla.mozilla.org 2031056) and Safari 26 to 27.0.1 a
  whole `esds` in place of two bytes (bugs.webkit.org 302253). Both records are made by the writer.

`mp4.test.mjs` holds the writer to ffmpeg's own files of the same streams, and `save-share.test.mjs` the choice, the words and the files the page
makes. `save-fails.test.mjs` holds what happens where an encoder fails, gives nothing or does not answer. The test browser has no AAC encoder: the tests put ffmpeg's in its place, so no browser's own AAC has been heard or measured.

## Sharing

"Share the video" (`#save-video-share`) stands before "Download the video" once a file is ready, and "Share the picture" (`#save-share`) beside
"Save picture" once a picture has been saved, one from the camera too (WB-72). Each opens the device's own list of where to send a file.

- It shows only where `navigator.canShare` takes the file. Elsewhere nothing is said.
- It is a press of its own: a browser opens the list only within a few seconds of a press, and a save takes longer.
- It hands over the file alone, with no title and no text, since some systems refuse a file that comes with one. The page sends nothing itself.
- A closed list says nothing. A refusal is told in a line of its own right under the button, which goes at the next press and with the button.
  For a file over 50 MB it says that this browser shares at most 50. [Chrome's
  `canShare` says yes to a larger file, and its `share` then refuses it.]
- "Share the video" goes when the download goes: with a new choice, and for a file that "Reduce flashing" does not offer. The warning on
  flashing stands beside both. "Share the picture" goes as soon as anything the picture is drawn or saved by changes: the intensity, a slider,
  the size, the kind of file, the original beside it, Reset, the flashing choice and its box, "Close your eyes", "Come up" and "Come down", a move
  to another second, "Drawn at" (`stalePicture` of `app.js`). Play and Pause keep it.
- The note in the panel speaks of sharing only where the page can share.

`save-share.test.mjs` holds it with a stand-in, since the test browser has no such list. No phone was tried.

## Saving a chosen photo as a video

For a chosen photo the button reads "Save a 10-second video" (WB-72): 240 frames at 24 a second, as long as the page's own scenes (guessed).

- **It comes up from the plain photo and goes back to it,** a third of the time each (guessed), so it goes round without a jump. A tick box
  (`#save-climb`), ticked at first, says so. Unticked, the intensity is steady and the first frame is the one on show, but for its trails. A
  photo that was never played opens with its eyes open, as it is on show, though a blink of the profile's can begin at second 0. With
  the deliriants the page can show a person or an insect over such a photo that is not in the video's first frame. The box
  is not there with no profile, since an effect alone has no course.
- **The effects go on from the second on show.** The course counts from the video's own start. All the frames go through one `Session`, so
  trails build up as they do on the page.
- **The size** is the Save panel's, within 1,920 by 1,080 either way up, each side to the nearest even number: a photo of 391 by 521 comes out
  at 392 by 522, and one of 3024 by 4032 at 1080 by 1440. The words when it is ready give it.
- **It has no sound, and says so.** Everything else is a video's save: the progress, "Stop", the count of flashes, the original beside it and
  the name. The photo on show stands still meanwhile and after.

## Saving a chosen picture

While a photo plays it is drawn within "Drawn at", which is smaller than a phone's photo. "Save picture" draws the photo once at the
size the Save panel gives (WB-66, `drawPhoto` of `app.js`), at the second on show and with the sliders, the version, the closed eyes
and the flash box as they are. It is drawn off the screen, so the canvas stays as it was.

- **It says so first** (WB-70, `savePicture`). "Saving the picture..." shows under the button, in a place kept for it so that nothing moves, a frame is painted with it, and only then
  is the photo drawn: the page stands still while it is. The button is off until the file is made. A file that cannot be
  written is told in a line, which the next save that works takes away. The line is brought into sight,
  since on a phone it stands below the open panel.
- **It is the frame on show, drawn by itself.** `photoFrame` draws it through a `Session` of its own as a clip's frame, so a blink on
  show is in the file. A photo that has not been played or moved is drawn alone, as it is on show.
- **What still differs from the canvas:** it has no trails, nothing of an effect that needs the frames before it, none of the slow
  swell of a profile's `settle` and none of the flash guard's softening (measured, `docs/reports/WB-66.md`).
- **The size.** The effects are drawn at the size chosen, so a smaller size takes less memory and time. The list opens on a smaller
  size than a phone's photo ([layout.md](layout.md), "The layout"). The original beside it is the photo at the same size.
- **A device that cannot draw it so large** says so, takes the sizes it cannot draw off the list and chooses the next size down,
  which the next press draws. It is told by the device's largest texture, by a texture that could not be made, by the browser's
  report that memory ran out, and by a read-back there is no memory for. The line goes with a save that works, and the line and the
  smaller size go with the next picture.
- **A browser that takes the graphics away** while the picture is drawn: nothing is saved, and a line says to reload the page and
  choose a smaller size. Bringing the graphics back is not built yet.
- **What it takes.** A photo of 4032 by 3024 takes 377 to 845 MB of textures at the size the list opens on, 1440 high, and 1.7 to
  3.6 GB at full size, by the draft (`docs/reports/WB-66.md`).
- Sound for a chosen picture is not built yet.
