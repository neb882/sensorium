# WB-77: a recording is decoded when it is saved, not played

> **Status 2026-12-27:** built. A trial met this order, a second reader attacked it and mended it, and both patches were taken as they stood. `docs/reports/WB-77.md` has the figures.

**Branch:** the session branch, on top of WB-76 (`dc1789d`).

## Why

"Save video" on a recording of the camera failed once in CI. Two of its frames stood a millisecond apart. Chromium's recorder writes an MP4 in fragments, which `web/lib/demux.js` refuses, so the save plays the file.

Tried: 20 recordings of 2.5 seconds by the page's recorder, made and saved on a sixth of a core.

| Films | Played, as now | Decoded, the trial |
|---|---|---|
| every frame kept | 14 | 20 |
| one or two frames short, and said to be done | 6 | 0 |
| failed | 0 | 0 |
| some frame with another's picture | 9 | 0 seen |
| time for each | 11.2 to 17.0 s | 5.7 to 7.1 s |

Of 24 such recordings 17 hold frames under 2 ms apart, the nearest 0.05 ms. The wrong pictures were found by comparing the films. In the two looked at further, the decoded film agrees with the recording and the played one does not.

## What to build

`web/lib/demux.js` reads the fragments into the lists that `isoTrack` fills from the sample table. Colour, turn and codec come from `moov` as now. `save-video.js` does not change (it did later: see below).

1. **The walk.** The top boxes' headers are read by windows (`windowed`). Each `moof` is read whole and no `mdat` is. Stop ends the walk. [A file of 20,000 fragments took 31 seconds with a slice for each header, and 0.2 with windows.]
2. **Defaults.** A frame's duration, size and flags come from its `trun`, else from `tfhd`, else from `trex`. A `trun`'s flags for its first frame go before those of `tfhd`.
3. **Places.** The base is the place in the file that `tfhd` gives. Else it is the start of the `moof`, where `default-base-is-moof` is set. Else it is the end of the track before it in that `moof`, or the start of the `moof` for the first. A `trun` with an offset starts at base plus offset. One with none goes on where the one before ended.
4. **Times.** `tfdt` sets the decode time. Without it a fragment goes on from the end of the one before, or of the frames in `moov`.
5. **Key frames** are those with neither flag 0x10000 nor 0x1000000.
6. **What is shown when** follows ffmpeg's reader, and so Chromium. Composition offsets are signed in both versions. The edit list's start is taken off. Its length is passed over. No first frame is moved to 0. With negative offsets every frame is shown later by the most negative one. [One limit stays: see the end.]
7. **Several tracks.** The first video track is taken, as now. The others are walked for their places.
8. **Refused with `Unreadable`,** so that the save plays the file:
   - frames in `moov` and in fragments, with an edit list or a negative offset [Chromium moves the two differently: tried];
   - an edit's length that leaves frames out [Chromium shows them: tried], and an empty edit;
   - a `moof` past the end of the file, a frame that is not wholly in the file (its place can be negative), and a frame of no bytes;
   - more than 2,097,152 frames in fragments, or that many of one size in `moov` (guessed: 9 hours at 60 a second) [a few bytes can claim any count, and the reader ran out of memory: tried];
   - `duration-is-empty`, a second sample description, a `tfdt` before the last frame, a `trun` that ends too soon;
   - no `mvex`, a track with no `trex`, a `moov` after a `moof`, and indexes over 256 MiB together.

A file with no `moof` is read as before.

## Checks

| Check | How it is measured | Fails when |
|---|---|---|
| Nine of ffmpeg's `-movflags`, B-frames, sound first | 48 frames against `ffprobe`: both times, duration, key, size, place. Bytes, keys and steps against the same clip not in fragments | one differs, or a time by over 0.000001 s |
| What ffmpeg does not write: two runs, no `tfdt`, each kind of base, each place of a default, a pause | files made in the test, held the same way. A second run with no place is held by its bytes alone: `ffprobe` starts it where the first began | the same |
| An edit that starts later | starts of 0, 2,048 and 6,144 units leave out 0, 2 and 10 frames | another count |
| What cannot be read | 13 files, and one whose `moof` says it is 300 MiB: each `Unreadable` for its own reason | one is read, or fails in another way |
| A hostile file | a frame before the start of the file, and runs that claim millions of frames, of the picture and of the sound | it is not refused at once |
| Two video tracks | against `ffprobe`, plain and in fragments | a frame of the other is taken |
| Little is read | a 28 MB file: 0.53 MB read in the trial. 48 small fragments: under 12 reads | over a quarter of the file, or 12 reads or more |
| Four fragmented files saved both ways | the same frames and times, within 3 levels | one frame differs |
| A recording is decoded | pairs 1 ms apart, the tab counted as hidden from the press to the end. A played save waits then, and says so | it waits, a frame is lost, or a time is off by 0.0001 s |
| The same, on a sixth of a core (`docs/page/tests.md` has the commands) | 6 runs: 6 passed in the trial | one fails |
| Time, in the report | `saveVideo` on a ten-second recording with `tests/profiles/example.json` at 0.5, as MP4, from the call to its result, old and new code on one machine. At 1280 by 720: 28.3 to 29.6 s before, 17.8 to 19.5 after. At 320 by 240: 13.4 to 13.5, and 2.1 to 2.2 | slower than before |
| Colour, in the report | one file saved with `reader` played and decoded, both films decoded by ffmpeg, frame against frame, the mean difference of RGB, three ten-second recordings: first pictures 0.000 levels apart, last at most 0.018, worst 0.027 | over 1 level |

Break each rule and name the test that failed. In the trial 24 breaks each failed a test. The second reader made 17 more, and 10 went unnoticed. Two more tests hold 9 of those. The tenth is harmless: a fragment that starts at the last frame's own time.

The trial's `demux.test.mjs` passed with ffmpeg 6.1.1 and 9.0.2. CI has 8.0.1: read its run.

## Tests that hold the opposite today

- `demux.test.mjs:201`: a fragmented MP4 is refused. That part goes.
- `save-decoded.test.mjs:271`: a fragmented MP4 is saved by playing. Only the Ogg file stays.
- `recordtools.mjs`, `turning()`: pictures 33 ms apart, so that a played save holds them. It gets `pairs`, which gives them.
- `camera-record.test.mjs`, the save: it takes the pairs, and compares times too.

## Added on 2026-12-27, after CI's run on f858e39 failed

This order said that Chromium writes no two frames at one time. On CI's machine it did, and the save went back to playing the file. Handed three
pictures in one go here, it does so in every recording. The same run showed a second fault: a picture of a new shape, as when a phone is turned,
breaks the file for good if it is in it before the page has ended the recording.

1. `save-video.js`: each frame the decoder is given has a microsecond of its own (`stamped`). Frames at one time go 12 apart, in the order the decoder gives them.
   A WebM with two frames in one millisecond is decoded by the same change.
2. `camera.js`: `avc3` is asked for before `avc1`. It keeps the picture's shape beside the pictures, so the file plays on.

| Check | Fails when |
|---|---|
| 24 frames in pairs at one time, in an MP4 and in a WebM (`save-decoded.test.mjs`) | the save is played, a frame is missing, or one is nearer to its neighbour's picture than to its own |
| The recorder goes on for 0.3 seconds after the turn (`camera-record-ends.test.mjs`) | the recording is dropped, stops before its end, or is saved by playing it, with a frame missing or an empty picture |

## Not in this order: limits that stay

- **A WebM the page writes** puts such a pair at one time.
- **VP9 in Chromium's MP4** says level 0, which its decoder refuses. H.264 in Chromium's WebM has no configuration where the reader looks. Both are played. The page asks for neither first.
- **A played save** still loses frames of such pairs, and draws the wrong picture at some.
- **Frames in both places with an edit list:** the one file tried could be saved by neither way.
- **A recording cut off in its last fragment** is refused, and played.
- **An index and later negative offsets.** In a file with a full index of its fragments (`sidx`) whose first fragment has no negative offset, 13 of 75
  frames stood 0.12 s later than in `ffprobe`. The film was whole, where a played save of that file failed. No recorder seen writes one.
- **Hidden** means another tab or window on a computer, tried by the page's own fake of one. Whether a save goes on when a phone is locked or shows another
  app is not known.
- **Safari** writes the same kind of MP4, by one public test (<https://blog.addpipe.com/duration-in-mp4-files-produced-by-chrome-safari/>). Not tried. Nor were Firefox, a phone, or a tab really hidden.
