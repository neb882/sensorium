# PF-05: the page answers at once

> **Status 2026-12-25:** built, its mends made on FX-100's branch, and merged with it (docs/reports/PF-05.md).

**Branch:** `pf-05`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Steps 1 and 2 are the larger part of it.

It starts once AU-28 (the sound's player and worker) and WB-71 (`start()`, `index.html`, `style.css`) are in that branch. Read what they changed first: a line quoted here may stand elsewhere.

## Decides

Four waits stand between a press and what a visitor came for. Each was measured on 1121f4b, and each cure was tried in a copy. "Slow line" is 1.6 Mbit a second and 150 ms, with gzip and HTTP/2 as the published page has them, at 390 by 844.

| What a visitor meets | Today | In the trial |
|---|---|---|
| The flash notice and the picture on a slow line, from the start of the load | 5.8 to 6.4 s of a dark page that says "Starting." | 0.5 to 0.8 s |
| A substance pressed late in the 30-second course (LSD, second 24) | sinks from 0.32 of 0.50 to nothing in 6 s, then climbs for 10 s | 0.50 of 0.50 after 2 s |
| The deliriants' sound on a slow line | 28 s after the press | 4.5 s |
| LSD's sound on that line, pressed 1.6 s after the deliriants | 28 s after the press | 4.4 s |
| The opening video with the processor slowed four times and the drawing taken out | 10 to 11 frames a second of 24 | 16 to 18 |

These hold on a graphics card too: they are bytes, places in the course, waits for files, and script. No milliseconds of drawing are used, because there is no card here.

The come-up, the hold and the come-down stay the default for a video. What changes is the first come-up after a visitor has chosen something: 3 seconds of play and not 10 (guessed). The next rounds climb slowly, as today, and a saved video keeps its course.

## Files

May touch: `web/app.js`; `web/index.html`; `web/style.css`; new `web/first.js` and `web/first.jpg`; `web/lib/test-clip.js`, `frameAt` alone; `web/lib/sound/player.js`; `web/lib/sound/worker.js`; `tools/page_previews.mjs`, to write `first.jpg`; new `tools/first_visit.mjs`; `tools/README.md`; `docs/EFFECTS.md` and `web/README.md` where they say how a page effect is added, for that command;
new `web/tests/first-paint.test.mjs` and `web/tests/press.test.mjs`; `web/tests/video-loop.test.mjs`, `opening.test.mjs`, `ui.test.mjs`, `sound-page.test.mjs`, `sound-recorded-page.test.mjs`, `come-up.test.mjs`, `flash-notice.test.mjs`; `tools/ci_seconds.json`, if a new file must be in it;
`web/README.md` ("Files"), `docs/page/course.md`, `docs/page/sound.md`, `docs/page/test-video.md`, `docs/page/video.md` (what a waiting video shows; the opening video is 640 by 360 there, and not 512 by 288), `docs/page/flashing.md` (when the notice shows, no more), `docs/reports/PF-05.md` and its folder.

May not touch: `web/lib/people.js`, `web/effects/`, the drafts and `web/tests/places.test.mjs`, which other orders are in; `course`, `courseDark`, `courseHeard`, `courseInfo` and `climb` in `web/lib/profile.js`, which are the Python's to the last bit; `web/lib/sound/render.js` and `guard.js`; `web/lib/save-video.js`; the rating page; the words of the flash notice and the flash guard; `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Do

1. **A press shows** (`web/app.js`, the sound's player and worker).
   - The course gets a start of its own: `courseSeconds` counts from where the video stood at the press, round the length of the course. Every reader of the course goes through it, so the way in of DMT and the black of the come-down fall where they were made to fall, whatever second of the video the press came at. The video itself is not moved.
   - The blinks do not follow it: they are timed by the video's own second (`info.seconds` in `web/effects/blinks.js`, which this order does not touch). At second 0 psilocybin, LSD and DMT are inside one. So `app.js` holds the eyes open, by the `open` flag of the session's `frame` that the camera's warm-up uses, on a paused frame and for the first 3 seconds after a press. It does so only where the course has a come-up. [With no course the page's frames are held to the Python's, blinks and all.] A held "Close your eyes" is heeded as today.
   - Until the course starts again its come-up lasts 3 seconds, or the visitor's own where that is shorter. Then it is the slow one again. A course with no come-up gets none.
   - Where it begins: at 0 when the notice is answered. At 1 second for a press on a substance while the video plays, so that the new substance is seen in the first frame, at a quarter of the intensity set or more, and in full 2 seconds later. Just past the come-up for whatever is paused, so that a paused frame shows the substance at the intensity set.
   - So a chosen video that waits for Play is drawn changed. Today it says "0.00 of 0.50" and "nothing is changed". It still waits for Play, and Play does not move the start: the video goes on at the intensity it was drawn at, and climbs again only as the course comes round. [A start at 0 would take the changed picture back to plain.]
   - The opening video is the exception: it is paused for a moment only because it is about to play, and is drawn at 0 there. Where the device asks for reduced motion it does wait, and is drawn at the intensity set. [Drawn in full there, every effect was made at once and the first drawn frame came about 5 s later in software.]
   - Choosing in "Come up" or "Come down" puts the plain course back, from the video's start: the visitor asked for that one.
   - The sound is made for the same course. The worker turns its input so that the course begins at the press, renders with the quick come-up, and turns the result back. The start can be below 0, so take the remainder that is never negative. [A negative one left a chosen video with no changed sound.]
     Turning joins the input's end to its beginning, so a clip that is loud at both has caps up to 3 dB over the real input's. So where the start is not 0, run `guard` once more over the track turned back, with `limits` from `caps` of the input laid end to end and not turned.
   - From the end of the slow come-up on, both courses are the same. Once there, and once no sound is being made, ask for the sound of the slow one, so that it is in place before the next round. [Asked for while the first was being made, it threw the first away.]
   - The camera and a chosen picture are as they are. A save takes `passSpan()` and no start of its own.
2. **The page is there from the first paint** (`web/index.html`, `web/first.js`, `web/style.css`, `start()`).
   - `#app` is in the markup unhidden: the picture's place, the six buttons with their names, Intensity, the three buttons under it and the two notes under the picture. What cannot be used yet is `inert`, "About" too. When the page can act, nothing on it has moved.
   - `web/first.jpg` is the opening video's first frame, 640 by 360, from `testFrame(0, 'hillside')`, under 40,000 bytes (quality 55 gave 29,396). [`testFrame(0)` alone is the moss path.] It lies over the canvas until the first draw of any kind. `profiles/previews/none.jpg` will not do: it is the whole photograph, and the picture would jump. Its source is the hillside's, as `web/scenes/SOURCES.md` has it: name it in `web/README.md` ("Files").
   - `web/first.js` is a plain script of the page's own, before the module. With no answer kept it shows the notice, with the focus and the Escape key as `openNotice` has them. A press before the page can act is kept: the notice goes, the plain picture stands, the line says "Getting the effects ready.", and the page plays as soon as it can with no second press. Such a visit is still a first visit. The app does not take the focus a second time.
   - `first.js` also asks for every module the page will need, by `modulepreload`, 111 today. Put the links in by script and not in the markup. [In the markup the 111 files shared the line with the style sheet, and in two of three loads the first paint came at 3.8 s.]
   - `start()` asks for `effects.json`, `sound-effects.json`, `profiles/index.json` and the opening photograph (`readPhoto(OPENING)`) side by side. Not the photograph where the tab starts still. [`places.test.mjs` counts what such a tab fetches, and failed until this was so.]
   - Where the page cannot draw or cannot start, `#app` is hidden again and the line says why, as today. "Starting." stands where it moves nothing and covers nothing.
3. **No sound waits for the readings** (`web/lib/sound/player.js`).
   - The deliriants' track is made at once without the voices, which the worker already does when it has no readings. The four readings, 2.75 MB, are asked for once that track is heard. When they are there the track is made again and comes in by the crossfade under the guard, if the substance on show still wants them. So the people's pictures have the line first.
   - `soundState().busy` stays true while the readings are on their way.
4. **The opening video's frames in a third of the time** (`frameAt` in `web/lib/test-clip.js`).
   - `Uint8ClampedArray` rounds half to even and holds to 0 to 255 by itself, so `roundHalfEven`, and the call and the array for each number, can go. The bytes stay the Python's. In Node a frame went from 9.8 to 2.7 ms, with no byte different in 240 frames.

## What would be wrong

The picture at full strength with the sound of the come-up, or the other way round, for longer than the sound takes to make. A press that shows black. A paused picture that goes back to plain. A layout that jumps as the modules come. A notice whose buttons do nothing. A place in a held course where the picture jumps because the come-up's length changed under it: `sinceTop` moves with it, so the change is made only as the course starts again.

## Done when

- `press.test.mjs`, with profiles light enough to play in software: a press at seconds 2, 8, 15, 22 and 28 of the course gives a fifth of the intensity set or more on the first frame, and all of it on every frame from 2.1 to 18 seconds after the press, by the video's time.
  Today the lowest share from 2.1 to 9 s after those five presses is 0.36, 1.00, 0.63, 0.00 and 0.00. In the trial it was 1.00 from 2.1 to 18 s after each, and 0.26 or more on the first frame. 0.8 of the intensity was there 1.0 to 1.2 s after a press and 2.2 s after the notice.
  The next round's come-up is 10 seconds again. The same press on a paused video gives the intensity set, and the frame is the one drawn with the eyes held open, every byte. A chosen video of 8 seconds, never played, is drawn at the intensity set: today 0.00, in the trial 0.50.
- The sound, in Node, with the worker driven as `sound-worker.test.mjs` drives it: with a start of 0 and a come-up of 10 the track is `renderSteps`' of the input laid end to end, every byte, as today. With a start of 7.25 s, and of 4 s below 0, it is the track of the turned input turned back and then guarded by the real input's caps, every byte. The trial met all three for the five drafts, without that second guard. Today's worker takes no start and fails the last two.
  For the five drafts at the intensity they open at, no figure of `caps` of the track is above that of its input: in the trial the highest was 1.00 of it. Hold the same for an input that is loud for 0.2 seconds at each end and quiet between (a 200 Hz tone at 0.2 and 0.01), with an entry that raises what is quiet: without the second guard the caps were passed 1.41 times. Break the turn, and then each guard, and show that a test fails each time.
- `first-paint.test.mjs`, with `app.js` held back 3 seconds: the notice is up and `first.jpg` drawn before it comes; a press then is kept and the video plays with no other; a later visit sees no notice. `#frame`, `#flash-made`, `#substances`, its last button, `#intensity` and `#own-open` are at the same place to 1 pixel before and after, at 390 by 844 and 1280 by 800 (in the trial, the same to a tenth of a pixel; today none of them is there before `app.js`). The names on the buttons are those the page builds. `first.jpg` is the hillside: the mean of each block of 64 pixels is within 4 levels of `testFrame(0, 'hillside')`'s. The list in `first.js` is the graph of static imports from `app.js`, no file more and none less. One command writes that list (`node tools/first_visit.mjs --modules`), and the test that fails for a new module names it. [Every order that adds a module meets it.]
- With the readings held back by the test, the deliriants' sound comes without voices, and so does the sound of another substance pressed next. Let go with the deliriants on show, the voices come. The first two fail today.
- `test-clip.test.mjs` passes unchanged, as in the trial: the frames are the Python's, every byte.
- At intensity 0 the picture on show after a press is a frame of the opening video, every byte (so in the trial for LSD, DMT and the deliriants). A saved video's frames and sound are what they were.
- These pass: `come-up`, `come-down`, `opening`, `flash-notice`, `video-loop`, `still-clip`, `keep-settings`, `apparitions`, `sound-worker`, `sound-page`, `sound-recorded-page`, `test-clip`, `test-clip-page`, `prepare`, `camera`, `places`, `ui`, `version`, `versions`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.
  Every one of these browser files was run with the trial in place. Five tests failed, and are to be mended with what they prove kept: the two in `video-loop` that read the come-down by the video's last half second (read it by the course's); the two in `opening` that count the photograph as not yet asked for; the one in `ui` that allows one script tag alone.

## Report

The form in `.claude/agents/sn-builder.md`, and `docs/reports/PF-05.md` with the first table above measured again on the branch and on the commit before it, two runs each. `tools/first_visit.mjs` measures its first row: a server with gzip and HTTP/2, and the browser's own slowed line.
A certificate made on the spot keeps the browser from storing files, so a file asked for twice is fetched twice there and not on the published page.
Under `docs/reports/PF-05/`, each a JPEG under 400,000 bytes: for each draft one strip of 1, 2, 3 and 5 seconds after a press at the start, before above and after below; the first paint and the ready page at both sizes. Give the count of `uv run sensorium flash` for the first 6 seconds of each draft after a press.
Say how many programs are made in the first 3 seconds after a first press on each substance, before and after. They come closer together now, and a slow device may stop for longer in one piece. If so, say it and leave it.
Say what was not tried on an iPhone: there a press kept by `first.js` may not start the sound, which then starts with the next press.
