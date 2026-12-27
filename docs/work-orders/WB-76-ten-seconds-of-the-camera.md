# WB-76: ten seconds of the camera, to keep and share

> **Status 2026-12-27:** live on `main` (4882a30). A real camera, a phone and Safari have not been tried. Both rounds are built; WB-77 mends how its recording is saved.

**Branch:** `wb-76`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Lines are those of `7b40ee3`.

## What a visitor gets

While the camera runs, a round button stands on the picture where Play stands for a video. A press records the camera for ten seconds, shown plain, with the seconds beside the button. Then the recording plays with the effects on, in the same substance, strength and version. It is saved and shared as any video is.

## The choice

The page records the camera's own picture and opens it as a video the visitor chose. A file of what is drawn holds only what the device drew in time: 114 of the camera's 300 frames at 11.4 a second (tried). Recording the camera while the effects are drawn lost most frames too, so this order shows the camera plain for the ten seconds.

| Tried in software graphics: H.264, a made-up camera at 30 a second | Frames in ten seconds | Largest gap |
|---|---|---|
| ketamine draft drawn at 640 meanwhile | 132 | 1.13 s |
| the same at 1280 by 720 | 37 | 1.83 s |
| the camera shown plain | 302 | 0.04 s |

The price: the effects are not seen for those ten seconds, and the film is drawn afterwards.

## What is there today

- `web/app.js:2668` hides "Save video" for the camera.
- `loadPicture(blob, { back: true })` (2558) opens a file and keeps the version. A paused video opens at the strength set (`beginCourse`, 279).
- `drawInput` (1115) shows the input with no effect and no guard.
- `#transport` (`web/index.html:44`) shows for the camera with nothing in it.
- `lib/demux.js` refuses a recorder's MP4, which is in fragments. Its save plays the file instead, and kept 304 of 304 frames (tried). It waits while the tab is hidden.

## What to build

1. **The recorder, `web/lib/camera.js`.** It takes the camera's picture track and no sound, whether the microphone's box is ticked or not.
   - Kinds, the first the browser takes: `video/mp4;codecs=avc1.42E01E`, `video/webm;codecs=vp9`, `video/mp4`, `video/webm`. [Safari records WebM only from 18.4 (<https://webkit.org/blog/16574/webkit-features-in-safari-18-4/>). A plain `video/mp4` gives VP9 in Chromium.]
   - 8 million bits a second (guessed). No timeslice: with one, a WebM has no length (tried).
   - It counts from the recorder's `start` event and gives one `File`.
2. **The button, `web/index.html` and `web/style.css`.** `#record` in `#transport`, 40 by 40: a red dot, and a square while it records. Beside it "4 of 10", or the number alone where that does not fit, in no live region.
   - It shows only while the camera runs, where a kind above is taken and `canSave()` is true.
   - "Flip camera" is hidden while it records. [With it on show the count overlapped "Hold to compare" at 320 wide in the full view: tried with two cameras.]
   - While it records, the bar does not fade (`style.css:78`) and the full view's controls stay (`rest` in `wakeFull`). So one tap always stops it.
3. **Recording, `web/app.js`.**
   - The press opens closed eyes. `draw()` goes to `drawInput` while it records.
   - At the end: `loadPicture(file, { back: true })`, then play, unless the device asks for reduced motion. Focus goes to Play.
   - `show()` taking the camera away drops the recording. [A file chosen before the press and still being read took its number before it, so a look at `state.pictureSeq` does not tell.] `stopCamera` ends the recording first and opens it in place of going back.
   - Where a file or a scene is still being read as the recording ends, the recording waits for it, and opens only if that came to nothing. [`loadPicture` takes a new number, so the recording would win over a choice made after it.]
   - Where the camera goes on, it is drawn as after "Hold to compare". A warm-up cut short starts again, as in `graphicsBack`.
4. **The note, `web/index.html`.** `#recording-note` in `#notes`, which the full view shows too. There it goes with the controls once the recording plays.
5. **The save's words, `web/app.js`.** The page remembers which file is a recording, also after the camera was on again.

The recording has the course of any video: at full strength as it opens, one climb and one fall in the saved file. [The owner's word: a video comes up and comes down.]

## States

"Ends" means that what there is opens, if it is at least 1 second (guessed).

| When | What happens |
|---|---|
| The camera's first three seconds | Record can be pressed |
| A second press | It ends. Under 1 second the camera goes on |
| "Stop the camera", or the camera ends by itself | It ends. Under 1 second: as today |
| The page is hidden (a call, a lock, another tab), or the track is muted | It ends, and opens once the page is shown. Under 1 second the camera goes on |
| The picture changes size (a turned phone) | It ends at once |
| A file or a scene is chosen, before the press or after it, also one still being read as the recording ends | That wins. The recording is dropped. If it cannot be read, the recording opens |
| Substance, strength or version is changed | It goes on, and opens with what is set then |
| The graphics are lost | It goes on |
| A flip is under way | Record does nothing |
| The recorder fails | A line. The camera goes on |

**A change of size** was tried with a canvas for the camera. Stopped at the `<video>`'s `resize` or its first frame of another size, six of six recordings played to their end. Stopped 150 ms later, one ended in a decode error. `resize` also comes for the first size, so compare with `videoWidth` and `videoHeight` as read at the press, not with `clip.width`, which is read only at a start and a flip. After such an end, move to the last frame before `show`, and drop the recording with the "failed" line if `video.error` is set then. [`seek` in `lib/video.js` says nothing of a failure.] That last step is not tried. The check keeps H.264, the kind asked for first: VP9 played to its end six times of six without the stop, so with it the check could not fail.

## Words

| Where | Words |
|---|---|
| The button | "Record 10 seconds", then "Stop recording" |
| Note, while it records | Recording the camera as it is, without sound. The effects come on when it plays. |
| Note, after | Your recording: N seconds, without sound. (N from the recording, "1 second" for one.) It is in this page only, and goes when you close the page or choose something else. To keep or share it, press "Save" under the picture, then "Save video". In the full view, where that button is hidden: To keep or share it, leave full screen, press "Save", then "Save video". |
| Before that, if it ended early | The recording ended when you left the page. / when the camera stopped. / when the picture changed shape. |
| Too short | That was too short to keep. |
| Failed | The camera could not be recorded. |
| `CAMERA_ON`, for "Nothing is recorded or sent." | Nothing is recorded unless you press Record, and nothing is sent. |
| `#notice`, added | If you press Record, up to ten seconds are kept in this page until you close it or choose something else. |
| The save, on sound | Without sound: a recording of the camera has none. |

The same promises go into `docs/page/camera.md` (45 and 60) and `README.md` (36), with one more: the saved film is drawn again from the recording. `saving.md`, `layout.md`, `versions.md` and `video.md` in `docs/page/` get a sentence each.

## Checks

New file `web/tests/camera-record.test.mjs`: the made-up camera, a light profile, opened with `{ version: null }`, since version 0 is never dealt away. One test records ten seconds, the others two.

| Check | How it is measured |
|---|---|
| Ten seconds open by themselves and play | the clip is at least 9 seconds long, its time moves, and the camera's track has ended. With reduced motion it waits |
| No effect is drawn meanwhile | `data-draws` stands still while `data-compare-draws` rises |
| Substance, strength and version stay | the controls and `data-version`, before and after |
| The save holds the whole recording | `ffprobe` counts the same frames in both files. The words on sound are the new ones |
| No sound is recorded | with the microphone's box ticked, the recorder's stream has one track, a picture |
| Each row of the states | a case each, a file chosen before the press and still being read among them. The page is hidden as in `save-hidden.test.mjs`. A made-up `getUserMedia` gives a canvas that changes size, and the recording plays to its end with no error |
| No button for a picture or a video, nor without `MediaRecorder` or `VideoEncoder` | a case each |
| At 390 and 320 wide and in the full view, one tap stops it | with two cameras listed, nothing on the bar overlaps. With the focus taken off and the pointer away from the picture, its opacity is 1 after the time in which it would have faded, and the same steps without a recording do fade it [with the focus left on the button the bar stays by itself, so the check could not fail: tried] |
| The promise is true | `app.js` and `index.html` never say "Nothing is recorded" without "unless you press Record" |
| The recording is whole | in the report, on a quiet machine and not in CI: 1280 by 720, 30 a second, LSD at 0.6. At least 290 frames and no gap over 0.1 s, by `ffprobe` |

Break the code each test covers and say which test failed. Each passes on a machine six times slower (`docs/page/tests.md`).

## Tests that hold the opposite today

- `camera.test.mjs:114` and 115 still hold while the camera runs. Only their words change.
- `camera.test.mjs:202` measures the buttons on the picture. Add `#record`.
- `camera.test.mjs:247` passes whatever is said of recording. The check above mends that.

## The builder may change

`web/app.js`, `web/index.html`, `web/style.css`, `web/lib/camera.js`, `web/tests/camera.test.mjs`, the new test file, `tools/ci_seconds.json`, the documents named, `docs/reports/WB-76.md` and its folder.
Not: any effect, profile, golden hash or sound file, `lib/save-video.js`, `lib/demux.js`, the rating page, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Not in this order

- The effects on show while it records. That needs figures from a phone.
- The film as it would have been live to the second. A trial came within 3.4 levels of 255, with changes in many places.
- The room's sound. The page promises never to keep it, and only the owner can change that.
- Reading an MP4 in fragments, so that its save goes on in a hidden tab.
- The live picture of a phone turned while the camera runs. By reading, it may be squashed: its size is read only at a start and a flip.

## Report

`docs/reports/WB-76.md`, a page: each check with its figure, what was broken, and what was not tried. Pictures at 390 by 844, each under 400,000 bytes: before the press, while it records, the recording on show, and the last two in the full view.
Say plainly that no phone, Safari or Firefox was tried. Name what the owner can try in a minute: record, turn the phone, leave the page, save, share. Ask whether the effects are missed while it records.

## Round 2 (2026-12-26, after the review)

A reviewer broke the code and tried sequences the tests do not have. The build stands. These are to be mended on the same branch. Where this section and the order above differ, this one holds.

**A. Take `WB-76/round-2.diff`** (beside this file, made on `2ca18f4`, with two tests that fail without it):

1. "Stop the camera" while the recording waits for a file being read turned the camera off and left the microphone on. Both go at once.
2. After a recording too short to keep, stopped with the camera, the note and the button went on saying that it records until the earlier picture was read again.
3. A recorder's 20 seconds to give its file ran on while the page was hidden, so that a page put to sleep could lose the recording. Only shown seconds count. This part has no test yet: write one.

**B. The words.** With the camera on again the first recording is still held, so "goes when you choose something else" is not true. The note's last sentences become: `To keep or share it, press "Save", then "Save video". Only this page holds it, until you close it or open another picture or video.` In the full view: `To keep or share it, leave full screen, press "Save", then "Save video".` and the same end. About, the README and `docs/page/camera.md` say the same: kept in this page until you close it or open another picture or video.

**C. The button can be found.** It faded with the bar, and the builder's own picture shows it hard to see.

- While the camera runs, the part of the bar that holds `#record` does not fade, on the page. In the full view it goes with the other controls as now, and a touch brings it back.
- Beside the dot stands `10 s` before the press, where "4 of 10" stands after it. It is hidden where it does not fit, as "of 10" is. The button's own name says it to a screen reader, so the text is `aria-hidden`.

**D. Smaller faults the reviewer saw.**

1. The eyes closed by their button while it records did nothing to be seen, and the recording then opened nearly black. The button is hidden while it records, as "Flip camera" is, and its key does nothing then.
2. While the recording waits for a file that is still being read, the button said "Record 10 seconds" and did nothing. It is hidden then, and the note says `Your recording is made. It opens if the file you chose cannot be shown.`
3. A page left in the moment the recording opens let it play unseen. It plays once the page is shown, if it is still what is on show.
4. A recording whose length is not finite gave "1 second" and a save that failed. The page moves such a file to its far end once, so that the browser works its length out, and goes back to 0. If it has none after 5 seconds (guessed), "The camera could not be recorded." This was seen with a made-up length only. Whether Safari gives one is not known.
5. Without `MediaRecorder.isTypeSupported` the camera came on with an error in the console. There is then no button and no error.

**E. Tests.** The reviewer made 19 breaks that no test noticed. Hold these, each by the cheapest test that fails:

- a least length of 1.9 or of 0.05 seconds in place of 1;
- either of the two places that let the camera go, taken out;
- "1 seconds", and a count that runs one second ahead;
- the picture that "Save picture" keeps beside itself while it records;
- the way back to the start after the look at the last frame;
- the guard's jump and the new session as the camera goes on after a recording too short to keep;
- "Flip camera" shown again by a `devicechange` while it records;
- the bits a second handed to the recorder;
- the warm-up's note shown while it records.

The full view's test waits a fixed 3.5 seconds for a fade of 2.5. Wait for the fade itself.
Keep the file under 200 seconds on a quiet machine. If it grows past that, split it in two and say so in `tools/ci_seconds.json`.

**F. The report** gets a part "Round 2": what each of A to E became, its test, and a new `phone-1-before.jpg`. The rest of the report is made true again.
