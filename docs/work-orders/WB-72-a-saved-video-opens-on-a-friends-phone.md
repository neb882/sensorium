# WB-72: a saved video opens on a friend's phone, a photo is saved as a video, and a button shares it

> **Status 2026-12-25:** merged into the session branch after three rounds (`docs/reports/WB-72.md`).

**Branch:** `wb-72`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

It starts from the branch once WB-71, AU-28, PF-05 and FX-100 are on it, since all of them change `web/app.js`. A line quoted here may stand elsewhere by then.
AU-27 may come before it or after. Step 3 says what each case means.

## Decides

Today's page was used as a visitor would, at `b4f20df`, in the tests' browser. Four things stand between a save and a friend.

1. **The file is a WebM.** "Save video" on the scene every visit opens on gives `sensorium.webm`: AV1, 640 by 360, 10 seconds, 11.5 MB. Many phones, chats and older players do not show such a file (read, not tried on one).
2. **It is silent, though the page is not.** The page's own scenes are saved without their sound. The words are "Without sound: the sound made for this scene is played in the page and not saved."
3. **A chosen photo moves on the page, and is saved only as a still.** "Save video" is hidden while a photo is on show.
4. **There is no way to send it.** The file has to be downloaded, found and attached. The page has no Share button.

After this order a save is an MP4 of H.264 and AAC wherever the browser can make the whole of it, a photo saves as a 10-second video, a scene has its sound, and a button opens the device's own share sheet with the file in it.

A trial of all of it was built in a scratch copy and run in Chromium 153. It is `docs/work-orders/WB-72/trial.diff` (`git apply --directory=web docs/work-orders/WB-72/trial.diff`). Take the file out of the repository in your last commit.
It shows that the figures under "Done when" can be met. It is a trial and not the code to land: it has no tests and no documents. This order holds without it.

### What each browser can make

The first row was tried here. The rest was read on 2026-12-25 in MDN's tables, in Chromium's, WebKit's and Firefox's own sources and in their bug lists. No phone, no Safari and no Firefox was tried.

| Browser | H.264 | Sound | The file after this order |
|---|---|---|---|
| Chromium 153 and 158 on Linux | yes, in software | Opus, no AAC | MP4 where there is no sound to write, else WebM as today |
| Chrome and Edge on Windows and macOS, Chrome and Samsung Internet on Android | yes | AAC and Opus. Windows takes AAC at 96, 128, 160 or 192 kbit a second only | MP4 |
| Safari 26 and later, iPhone, iPad and Mac | yes | AAC and Opus | MP4 |
| Safari 16.4 to 18 | yes | no sound encoder at all | MP4 without sound. Today it is a file without sound too |
| Firefox 130 and later on a computer | yes | Opus, no AAC on any system | MP4 where there is no sound to write, else WebM as today |
| Firefox on Android | no | no | none, and the page says so, as today |

**Opus is not put in an MP4.** The browsers allow it. The players that refuse a WebM are the ones most likely to refuse that too, and the visitor would have a file named MP4 without a sound.

### The writer is our own

`web/lib/mp4.js`, about 200 lines, takes the calls `WebmWriter` takes. The trial's is 201 lines and 12 KB.
The library that does the same is `mp4-muxer` 5.2.2 (MIT, <https://github.com/Vanilagy/mp4-muxer>): 69 KB, or 31 KB made small. Its maker has put it aside for `mediabunny` (MPL 2.0), which is many times larger. Copying it would add a licence to carry and code nobody here has read, for one kind of file.

**The file is not fragmented.** A save is held in memory until it is offered, so every size is known before the first byte is written. The index goes first and the frames after it. A player starts before it has read the whole file, and a program that knows no fragments reads it too.

**Two things the browsers give wrongly are not used.** Firefox writes a malformed `avcC` (bugzilla.mozilla.org 2031056, open). Safari 26 to 27.0.1 gives a whole `esds` where the two bytes that describe AAC belong (bugs.webkit.org 302253, mended in WebKit on 2026-10-22). So the H.264 is asked for with start codes (`avc: { format: 'annexb' }`), and both records are made here.

### MP4 is the default, and what it costs

A list in the Save panel offers "MP4, for phones and chats", chosen at first, and "WebM". [A finer file that a friend cannot open is no use to them.]

It costs something on dim, smooth pictures, which are what the deliriant and ketamine drafts give. The browser tried here holds H.264 at a bit rate and not at a quality. On WB-37's dim wall through `deliriants-draft` at 0.05, 0.35 of the blocks of frame 25 are flat in the trial's MP4 and 0.02 in today's WebM.
More bits do not help: 0.1, 0.2, 0.3 and 0.45 bits a pixel gave 0.34 to 0.36, since this browser's encoder never goes finer. The squares can just be seen on a dark screen. How a phone's own encoder does is not known. So the WebM stays one choice away, and the note says what it is for.

### A photo as a video

- **10 seconds, 24 frames a second.** That is the length of the page's own scenes. It is short enough to send and long enough for a come-up (guessed).
- **It comes up from the plain photo and goes back to it,** a third of the time each. [The owner's word is that a video comes up and comes down. A friend sees what was changed, and the video goes round without a jump, since it starts and ends as the photo.]
  A tick box, ticked at first, says so. Without the tick the intensity is steady, and the first frame is the one on show, but for its trails.
- **The effects go on from the second on show.** The course counts from the video's own start.
- **At intensity 0** every frame is the photo, as near as the encoder keeps it.
- **It has no sound, and says so.** A chosen photo is silent on the page today (`soundState()` gives `none`). Over silence the drafts' made sounds come out at -46 to -62 dB, where a levelled video stands near -23, so nothing would be heard. A room's noise put under a photo would break "intensity 0 is the input unchanged". A sound for photos is an order of its own.

## Files

May touch:

- new `web/lib/mp4.js`; `web/lib/save-video.js`; `web/lib/webm.js`, only to share a helper
- `web/app.js`, only what the Save panel does: `show` where it shows and hides the panel's parts, `savePicture`, `forgetSave`, `offerSaved`, `SOUND_WORDS`, `startSave` and the listeners of the new controls
- in `web/app.js` too, the words `CAMERA_WARM` and `CAMERA_ON`, for "unless you share it"
- `web/index.html`, only the Save panel, the sentence of `#caution` and the one in `#notice` that says the picture stays on the device; `web/style.css`, only the Save panel
- new `web/tests/mp4.test.mjs` (node) and `web/tests/save-share.test.mjs` (browser); `web/tests/savetools.mjs`; `web/tests/save-video.test.mjs`, `save-panel.test.mjs`, `still-clip.test.mjs`, `version.test.mjs`, `places.test.mjs`, `ui.test.mjs`, `test-clip-page.test.mjs`, `camera.test.mjs`, only where they hold a word or a name this order changes; `tools/ci_seconds.json`, only the new files
- `docs/page/saving.md`, `docs/page/sound.md`, `docs/page/test-video.md`, `docs/page/tests.md`, `docs/page/versions.md`, `docs/page/video.md`, `docs/page/layout.md`, `docs/page/camera.md`, `web/README.md` and `README.md`, only where they speak of saving; `docs/reports/WB-72.md` and its folder

May not touch: `web/lib/sound/`, `web/lib/flash.js`, `web/lib/guard.js`, `web/lib/demux.js`, `web/lib/still-clip.js`, any effect, profile or scene, the rating page, `tools/page_clip.mjs` (it calls `saveVideo` and must go on getting a WebM), the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

### 1. The writer (`web/lib/mp4.js`)

- `new Mp4Writer({ video: { width, height, colour }, audio: { sampleRate, channels } or null })`, `addVideo(bytes, microseconds, key)`, `addAudio(bytes)`, `finish(seconds)`, which gives a Blob of type `video/mp4`.
- One picture track, `avc1`, and one sound track, `mp4a`. The parameter sets are taken out of the first key frame into `avcC`, and copies of them and access unit delimiters are left out of the frames. The colour goes into `colr` from the save's own `COLOUR`.
- Each picture keeps its own time, at 90,000 units a second, but the first, which is on show from 0. [A chosen video's first frame often stands a few milliseconds in. The trial's first writer lost that frame without a word, and its test missed it, since its streams began at 0. A gap at the start needs an empty edit, which `lib/demux.js` refuses, and so may a player.] Pictures stored in another order than they are shown in are written with `ctts`. [No browser tried makes them. A phone's encoder might.]
- The two tracks are laid in turns of half a second. `moov` stands before `mdat`. No date is written, so the same save gives the same bytes from the writer.
- An AAC encoder puts some samples before the sound, and WebCodecs does not say how many. The edit list leaves out 2,048. That is guessed: encoders differ from 1,024 to 2,112, so the sound may stand up to 21 milliseconds early or 1 late, which nobody notices. Say this at the constant.
- Give the Blob the parts as they are, and do not copy the whole file once more. Over 4 GB it throws with words a visitor can read.

### 2. The save writes it (`web/lib/save-video.js`)

- `saveVideo` takes `format`, `'webm'` unless told, and its result says which it made.
- **An MP4 is made only where the whole of it can be.** The browser must encode H.264 at this size. Where there is sound to write it must encode AAC, or be a browser that encodes no sound at all. Otherwise the file is today's WebM.
- **H.264:** High, then Main, then Baseline. Level 4.2 up to 8,704 blocks of 16 by 16 and 5.1 above. `bitrateMode: 'variable'`, `latencyMode: 'quality'`, 0.3 bits for each pixel of each frame at 30 a second, at least 2 and at most 40 million a second (guessed), and today's `SMALLER.bitrate` of that for "Smaller file". A key frame every 2 seconds, as today.
- H.264 takes even sizes only. A chosen video of an odd size is made one pixel smaller, for an MP4 alone. A photo's size is chosen even in step 5.
- **AAC:** `mp4a.40.2`, 48,000 a second, 192,000 bits for two channels and 128,000 for one. The sound goes through `soundToWrite`, as today, 0.25 dB down.
- The sound is read before the codec is chosen, since the choice hangs on whether there is any.
- **What stays as it is:** the loudness guard, the levelling, the flash count and who is offered a file, the dither, the frames and their times, the played and the decoded reader, the wait while the tab is hidden, "Stop", and every byte of a chosen video's WebM. [A scene's WebM gets a sound track in step 3, so it cannot stay the same.]

### 3. A scene has its sound

A scene's 10 seconds go through the same path as a chosen video's: levelled, changed by the profile, guarded, written.
If AU-27 is on the branch, its `readSound` already gives a scene's samples to a save. Keep it, and only send them to AAC as well. If it is not, take `sceneSound` of the clip's place at 48,000 a second for the 10 seconds, let its last 20 milliseconds fade to nothing, and say in the report that AU-27 will hand its recording to the same place.
`SOUND_WORDS` needs words that fit a scene: "the scene's sound" and not "the video's own".

### 4. The Save panel

- **The list "Video":** "MP4, for phones and chats" and "WebM". It shows whenever "Save video" does. Each list of the panel stands on one line with its label, and its words are whole, at 390 and at 320 wide. [In the trial "File" stands at the end of one line and its list on the next, and the new list is cut to "MP4, for pho".]
- **The name** ends in `.mp4` or `.webm`, by what was made. The version stays in it.
- **Where an MP4 was asked for and a WebM made,** the words when it is ready end with: "It is a WebM file, since this browser cannot make this one as an MP4. Some phones and chats do not open a WebM."
- **"Share the video"** stands before "Download the video" once a file is ready, and **"Share the picture"** beside "Save picture" once a picture has been saved.
  - It shows only where `navigator.canShare({ files: [file] })` says yes. Elsewhere nothing is said.
  - It shows for a picture from the camera too, as "Save picture" does.
  - It is a press of its own. [A browser opens the sheet only within a few seconds of a press, and a save takes longer.]
  - It hands over the file alone, with no title and no text. [Some systems refuse a file that comes with a text.] The rule in `CLAUDE.md` that a clip sent to a person goes with its flash count is for clips the project sends. What a visitor sends is theirs, and the warning is shown to them beside the button. That reading is the main session's.
  - A sheet the visitor closes says nothing. A refusal is told in one line. For a file over 50 MB the line says that this browser shares at most 50, and to save it smaller or download it. [Chrome's `canShare` says yes to a larger file and `share` then refuses it.]
  - It follows the download link: gone with a new choice, and not there for a file that "Reduce flashing" does not offer. The warning on flashing stands beside both, in its words of today.
- **What it tells them.** The line under the picture becomes "Nothing leaves your device unless you share it." The camera's two lines and the sentence in the About panel that promise the same get the same "unless you share it". `#save-video-note` stays as it is, hidden for a photo, but for the words on the kind of file below. Three new sentences stand in a paragraph of their own, for videos and pictures alike: "An MP4 opens on most phones and in most chats. A WebM keeps dim, smooth pictures finer. "Share" opens your device's own list of where to send the file, and nothing is sent until you choose there."
  Say "an MP4 file with sound, or a WebM file where this browser cannot" where the note says "a WebM file with sound".
- On a phone, 390 by 844, the Share button, the download and the words when it is ready are on the screen together when a save ends, without scrolling (WB-71 put the progress there).

### 5. A photo as a video

- "Save video" shows for a chosen photo and reads "Save a 10-second video". The tick box under the choices reads "The video starts as the plain photo, changes, and goes back to it".
- It is one `Session` for all 240 frames, so trails and other memory build up as they do on the page.
- The size is the Save panel's, within 1,920 by 1,080 either way up, as a phone's own video is, each side to the nearest even number (391 by 521 becomes 392 by 522). The words when it is ready give the size. A photo of 3024 by 4032 comes out at 1080 by 1440.
- Everything else is a video's save: progress, "Stop", the count of flashes, the original beside it, the version, the name. A photo on show stands still while it is saved, and after, as a video does.
- `docs/page/saving.md` ends with "'Save video' for a chosen picture, and sound for it, are not built yet." Only the second half stays true.

### 6. Tests, documents, report

- The tests' browser has no AAC encoder and no share sheet. Both get a stand-in in `savetools.mjs`: an `AudioEncoder` that answers for `mp4a.40.2` with packets that ffmpeg made of the very samples it was given, and a `navigator.share` that writes down what it got and whether a press was live. Give the first a switch that hands over a whole `esds` as its description, as Safari does.
- `saveAndWait` chooses "WebM" unless it is told otherwise. [Most clips of the present tests have no sound, so they would turn into MP4s and stop testing what they were written for.]
- Mend every document that says the page saves a WebM, that a scene is saved silent, or that a photo is saved only as a still.

## What would be wrong

A file that ends in `.mp4` and has lost its sound without a word. A sound out of step with the picture. A phone that shows the first frame and nothing after it. A Share button that does nothing when pressed, or that shows where the device has no sheet. A WebM that differs from today's. A photo's video that jumps as it goes round. Any words that let a visitor think the page itself sends the file.

## Done when

A short clip will do for most of these. The opening scene takes four minutes to save here, so its sound is best tested where `places.test.mjs` already saves the bedroom. For a photo take one of 320 by 240: a clip of 391 by 521 took 85 seconds here.
"Stand-in" is the AAC encoder or the share sheet of step 6.

| Check, each held by a test | Today | In the trial |
|---|---|---|
| Two H.264 streams that ffmpeg made, one with B frames, with AAC beside them, go through the writer in node. Every frame is the same picture at the same time as in ffmpeg's own file of the same streams, and `ffprobe` and `ffmpeg` print no warning | no writer | 144 of 144 and 180 of 180, 0 ms apart |
| The first third of each of those files, cut off there, gives its first frames | no writer | 48 of 144 and 60 of 180 |
| Tones that start at 0.5, 1.5 and so on start there in the file, within 1 ms, when the writer is told the encoder's real delay | no writer | 0.5000, 1.5000 and on to 5.5000 |
| A clip of 48 frames whose first stands 7 ms in keeps all 48, and the others keep their times | WebM: 48 | 48. The first writer kept 47 |
| `readContainer` of `lib/demux.js` reads the page's own MP4 back: its frames, H.264, BT.601 at limited range | no such file | so |
| A clip with sound, with the stand-in: `.mp4`, H.264 and AAC, the picture's step and the tone that starts with it within 45 ms, and the test browser plays it to its end and decodes its sound | WebM, 7 ms | 28 ms (ffmpeg's encoder puts 1,024 samples first and not 2,048) |
| The same with the description that Safari gives: the same file, byte for byte | no such file | the same SHA-256 |
| The same with no AAC, and again with no H.264: a WebM with Opus, and words that say why | a WebM with Opus | so, both |
| The same with no `AudioEncoder`: an MP4 without sound, and the words "Without sound: this browser cannot encode sound." | a WebM without sound, not tried | so |
| A scene saved, with the stand-in: 240 frames, 10 seconds, a sound track, and `sensorium loudness` against the levelled scene gives status 0 | the opening scene: 11.5 MB, no sound | 2.3 MB; loudest 0.4 second -21.4 dB, the levelled scene's -19.5 |
| The dim wall of WB-37: at most 0.04 flat as a WebM. As an MP4, at most 0.45, and the report gives the figure | 0.02 | 0.02 and 0.35 |
| "Share the video" and "Share the picture", with the stand-in: one press, live, hands over one file of the right name and type and nothing else. A closed sheet leaves the words as they were. A refusal is told | no such button | so. The words for a file over 50 MB were not tried |
| Without `navigator.canShare`, or where it says no: neither button | no such button | so without it |
| At 390 by 844, when a save ends: `#save-video-status`, "Share the video" and "Download the video" are on the screen, not covered, without scrolling | the words and "Stop" are (WB-71) | from 429 to 578 for a video, 467 to 558 for a photo |
| A chosen photo, LSD at 0.6: 240 frames at 24 a second, MP4 without any stand-in. Its first and last frames are within 3 levels of the photo on average, and its middle is not | "Save video" is hidden | 2.6, 2.0 and 26.0 levels |
| The same at intensity 0: every frame within 3 levels of the photo | hidden | 1.4 to 2.2 |
| With the tick taken away, on a paused photo at 0.6: the first frame's difference from the frame on show is at most a third of its difference from the photo | hidden | 6.0 against 26.9 levels (LSD), 2.2 against 17.9 (deliriants), 6.7 against 84.7 (DMT). What is left is the encoder's loss and the trails, which a file starts without |
| A photo of 3024 by 4032, through `tests/profiles/example.json`, comes out at 1080 by 1440 and under 50 MB. [Through a draft its 240 frames take about nine minutes here.] | hidden | 1080 by 1440, 1.4 MB for one second |
| A photo of 391 by 521 comes out in even numbers | hidden | 392 by 522 |
| A photo through the made-up flashing effect: in "Reduce flashing" neither the download nor Share, in "Show as made" both, with the warning beside them | hidden | so |
| `#caution` says "Nothing leaves your device unless you share it.", and nothing on the page is asked for from another site during a save and a share | "Nothing leaves your device." | so; no request elsewhere |

- For the report, and not for a test, since an encoder's bytes belong to one browser and one machine: the 2-second disc of `savetools.mjs`, with its tone and without, through `example.json` at 1, saved as "WebM" at the commit you started from and on your head, on one machine. The two SHA-256 of each are the same.
- Break each of these once and name the test that fails: the first frame's time, the edit list, the choice of MP4 without AAC, the sound left out of a scene, the share handed a text, the photo's come-down.
- `node --test`, one file at a time, on `mp4`, `save-share`, `save-video`, `save-panel`, `save-hidden`, `save-decoded`, `still-clip`, `places`, `version`, `ui`, `phone`, `fill-screen`, `flash-notice`, `lost-graphics`, `come-down`, `test-clip-page`, `camera` and `demux` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks".
  On the trial `save-panel`, `ui`, `save-video`, `save-hidden` and `places` passed whole, with `saveAndWait` choosing "WebM". Two tests failed and both for what this order changes: the first of `still-clip` holds "Save video" hidden for a photo, and the sixth of `version` holds the name the hidden link has before a save. The others were not run on it.
- Look at three frames of each kind of file you make, the first, the middle and the last, and at the panel at 390 by 844 when a save has ended. Put them under `docs/reports/WB-72/`, each below 400,000 bytes, with the bedroom or a scene as the photo.
- No hash in `tests/golden/` moves, and no file of an effect, a profile or a sound effect is in the diff.
- CI on the branch's head, read.

If the time runs short, leave out "Share the picture" first and then the tick box, with the come-up kept. Do not leave out the check of a clip that starts late, nor the one with Safari's description.

## Report

The form in `.claude/agents/sn-builder.md`. `docs/reports/WB-72.md` holds the table above with a column for your page, the bytes and the seconds a save took for each file you made, and the frames you looked at.
Say plainly that no phone, no Safari, no Firefox and no chat was tried, that nobody has listened, and that the AAC in the tests is ffmpeg's and not a browser's. Name what the owner can try in a minute on their own phone: save the opening scene, press "Share the video", send it to themselves, and open it.
