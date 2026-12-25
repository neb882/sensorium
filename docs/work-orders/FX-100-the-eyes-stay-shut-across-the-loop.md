# FX-100: the eyes stay shut across the loop

> **Status 2026-12-25:** built with PF-05 and merged after three rounds (docs/reports/FX-100.md).

**Branch:** `fx-100`, from `ccr-3336c323-o8d9o0`. AU-28, FX-99 and WB-71 are on it, and AU-28 is on `main` already, so until this order lands the sound goes behind the lids over an open picture. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. The change to the code is about ten lines. The time goes to the test, the strips and the documents.

## Decides

The page opens on a scene of 10 seconds that plays three times under one course of 30 seconds. The effects are told the scene's own second, which starts again at each loop, and the page makes everything new there. So for a visitor every loop is a break.

- Psilocybin and LSD never shut their eyes. At 10 and 20 seconds what is behind the eyelids stands there whole for a frame and is gone in half a second.
- DMT shuts its eyes for 0.7 seconds twice. Ketamine and the deliriants are cut off in the middle of a spell, and the next spell is the same one again.
- With "Eyes closed" held, the picture behind the lids changes to another at the loop.

The sound of AU-28 lays its spells on the course's 30 seconds already, and so do the swells of the profiles. So today the sound of psilocybin goes behind the lids from 17.5 to 23 seconds over an open picture.

**The picture goes over to the course's clock, whole.** Every effect, the follow, `settle` and the flash guard are told the second in the course (`courseSeconds`), and nothing is made new at a loop. This was built and tried on the page on 2026-12-25. Every figure below comes from that trial, on the hillside the page opens on, drawn in software at 640 by 360, 24 frames a second, with a clock of the test's own.

One clock is enough. No effect asks for the video's own second: what moves with the picture comes to it in the frame itself and by the follow (`info.moved`). So `info` gets no second time beside `seconds`.

## What a visitor sees in the 30 seconds after the notice

Version 0, at the intensities the list opens on.

| Draft | Today | After |
|---|---|---|
| psilocybin | At 10 and 20 seconds a whole picture of orange and blue forms for one frame, fading over half a second. The lids never come down. | No break. The lids come down at 18. Rings of six-sided cells and stars grow out of the dark and stay until 21.5, across the loop at 20, and fade as the lids open. |
| LSD | The same flash of another picture at 10 and 20. | No break. The lids come down at 20.3, with petals and webs of colour behind them until 22.9. |
| DMT | The lids shut at 9.3 and a golden place begins to show. At 10 it is gone in one frame for a violet one, which opens. A cut of the same kind at 20. | Shut from 9.3 to 15.2: the golden inside of the place grows out of the dark and one goes on through it. Then the open place, the hall, black, the scene. |
| ketamine | Into the void at 7. At 10 it is gone in one frame and the far window is back. From 15.8 the same void again, cut off at 20. | The void whole, from 7 to 12.3. The far window. Another part of the void from 19 to 23. |
| deliriants | Shut at 6.6, in the visitor's own scene. Somebody in green begins to show behind the lids. At 10 they are gone, the eyes are open, and somebody in purple stands there from nowhere. All of it again to 20. | Shut from 6.6 to 11.7. The one in green stays. The place turns into a street with a fruit stall. The eyes open, and later somebody walks across, from 16 to 19.5. Nobody comes or goes at a loop. |

Seconds the lids are wholly shut in the 30, by the blinks' own schedule. Wholly shut is where the `shut` that `shutOf` of `web/effects/blinks.js` gives, which is `closedness` times `closed`, is over 0.999. [`closedness` alone gives other figures: 13.0 for ketamine's 9.2.]

| Draft, at | Version 0, today and after | Version 1 | Version 2 |
|---|---|---|---|
| psilocybin, 0.5 | 0.0 and 3.0 (18.5 to 21.5) | 0.0 and 3.0 (16.6 to 19.6) | 0.0 and 0.0 |
| LSD, 0.5 | 0.0 and 2.2 (20.7 to 22.9) | 0.0 and 5.3 (11.9 to 14.7, 20.3 to 22.9) | 0.0 and 2.8 (11.4 to 14.2) |
| DMT, 0.95 | 1.3 and 5.9 (9.3 to 15.2) | 0.0 and 4.7 (15.9 to 20.6) | 0.0 and 5.9 (14.7 to 20.6) |
| ketamine, 0.7 | 7.2 and 9.2 (7.0 to 12.3, 19.0 to 23.0) | 6.8 and 5.7 (7.0 to 12.8) | 7.9 and 4.6 (7.0 to 11.6) |
| deliriants, 0.7 | 6.8 and 5.1 (6.6 to 11.7) | 5.6 and 5.1 (7.2 to 12.3) | 6.8 and 5.1 (6.6 to 11.7) |

Ketamine and the deliriants lose a second in the mean of 200 versions (7.2 to 6.3, 6.8 to 6.2), since two spells cut off become one that is whole. That is meant. Psilocybin goes from 0.8 to 2.8, LSD from 1.1 to 3.0, DMT from 3.5 to 6.1. In psilocybin's version 2 the first spell falls in the come-down and never shuts wholly. 25 of its 200 versions are shut for under a second, against 165 today. Leave it.

A visitor's own short video gains the same. On one of 8 seconds, today and after, in the mean of 100 versions: psilocybin 0.3 and 3.1, LSD 0.5 and 3.1, DMT 2.2 and 6.6, ketamine 4.9 and 6.4, the deliriants 4.4 and 6.8.

What comes slowly with the eyes open gains by the same clock. By the insects' schedule 36 of 200 versions of the deliriants have none in the 30 seconds today, and 2 after. As many people come as today.

## Files

May touch: `web/app.js` (`renderClipFrame`, `endCompare`, and comments); new `web/tests/loop-join.test.mjs`; `web/tests/come-up.test.mjs` (one line); `tools/ci_shards.py` and `tools/ci_seconds.json`, only if the new test needs a line there; `docs/page/course.md`, `closed-eyes.md`, `timing.md`, `video.md`, `test-video.md`, `docs/PROFILES.md`, where they say what happens at a loop; `docs/reports/FX-100.md` and its folder.

May not touch: anything under `web/effects/` and `web/lib/`, the drafts, `web/rate.html`, how a course is laid (`courseSpan`, `lapAt`, `seeLap`), the saved video, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If you find that an effect must change, stop and say which.

## Do

1. **One clock.** In `renderClipFrame` work out `running = courseSeconds(seconds)` first, and use it for: whether time went back (`running < state.last.running`), `repeat`, `info.seconds`, the guard's `begin` and `finish`, and the `seconds` of `state.calm.rest.step`. `state.last` keeps both, `{ index, seconds, running }`. `endCompare` compares `running` with the course's second of the frame on show.
   The video's own second stays where the video itself is meant: `heardNow(seconds)`, which reads the features of the video's sound; the camera's warm-up; and the check in `watchClip` that a paused frame is the one drawn already.
2. **What goes on over a loop:** the session with its trails, its follow, its people, insects and places, the number of the spell and so what is behind the lids, `settle`'s `rest`, and the guard's count.
   **What is given up, as today:** all of it where the course's own time goes back, which is where it starts again at intensity 0, and at a move of the position, another version, another profile, another size, and a Compare let go after the video went on. A change of "Come down" that takes the course's time back is one of these too.
3. **A video of the visitor's that jumps at its loop** is to the follow what a cut inside a video is. Nothing is to be done about it. In the trial, with a scene turned upside down at 5 seconds and back at its loop, LSD kept a faint ghost of the old picture for one frame, at the loop as at the cut in the middle. The first stretch behind the deliriants' lids is the visitor's own scene, so such a video jumps there as well, as it does before open eyes.
4. **DMT's places** are on the course's clock today, in the picture (`placeAt` in `web/effects/geometry.js`) and in the sound (`placesAt` in `web/lib/sound/render.js`). Both read `info.sinceTop`. Nothing changes there. Say so in the report after one look.
5. **PF-05** is being built on its own branch at the same time. It gives the course a start of its own, which `courseSeconds` counts from. Whichever of the two is merged second makes them fit. PF-05's sentence that the blinks do not follow that start is then no longer true. Its hold of the eyes on a paused frame is still needed: second 10 of the course lies in DMT's spell. A course that starts again in the middle of a loop gives up the session there. If PF-05 is not in your branch, write this in the report and do no more.
6. **The documents.** `docs/page/course.md`, "The picture" and "What an effect is told of the course" (which also says that nothing reads `sinceTop`: `geometry` does); `docs/page/timing.md`, "Each frame of a video is drawn with the values at that frame's own time"; `docs/PROFILES.md`, on `rest`, "a loop"; `docs/page/closed-eyes.md`, a sentence on which clock the blinks go by. `docs/page/test-video.md` and `docs/page/video.md` say that playing on from the end gives the session up, and that an effect is told the frame's own presented time: both are true only where there is no course. Where a video does not loop under a course the course's second is the video's own.
7. **The test.** `web/tests/loop-join.test.mjs` drives the page as a visitor opens it, with a clock of its own, so that a slow machine draws every frame. The way that worked: `openPage` with `course: null, start: null, flashing: 'made'` and an `init` that replaces `performance.now` with a number of the test's and `requestAnimationFrame` with a list; wait for the page and the draft with the list still let through; then hold it, add 1000/24 to the number for each frame, and run what is in the list. `Session.prototype.frame` is wrapped to read `info`, `out.w` and whether the session is new. Go to a loop five frames at a time (six come to a hair over the quarter of a second that the follow still takes as one run) and then frame by frame.

## What would be wrong

A picture that jumps at 10 or 20 seconds. A spell that starts again. The sound behind the lids while the picture is open. A trail of the last loop that stays. Anything different on a video of 30 seconds, with no course, on the camera, on a photo or in a saved file.

## Done when

- **One run.** Over the 30 seconds one session is made, at the first frame, and `info.index` and `info.seconds` rise without a break: 9.958, 10.000, 10.042. A new one is made as the course starts again. Today one is made at 10.000 and at 20.000 as well. The test fails with today's lines put back.
- **The seconds shut** are those of the table to within 0.1, for the five drafts at versions 0, 1 and 2, from the values and the seconds the page hands to `blinks`, every frame counted. [Every sixth frame misses the 0.1.] For this count the wrapped `Session.prototype.frame` writes down `info.seconds` and the values and gives back a frame without drawing it, `{ w: 0, moved: { x: 0, y: 0, speed: 0, cut: false }, blocks: { input, output } }` with two arrays of 576 zeros: 720 frames of DMT took 13 seconds so, and the 10,800 of the table would take an hour drawn. They lie within the sound's spans (`blinkSpans` of `web/lib/sound/render.js`).
- **The loop.** The mean change of the canvas from the frame before, at 320 by 180 in levels of 255, is at the loop's first frame no more than 1.2 times the largest of the two frames before it and the two after. In the trial:

  | Where | Today | After | The frames beside it, after |
  |---|---|---|---|
  | ketamine 0, at 10, shut | 50.3 | 1.5 | 1.5 to 1.6 |
  | ketamine 0, at 20, shut | 50.6 | 1.7 | 1.5 to 1.8 |
  | deliriants 0, at 10, shut | 19.3 | 2.3 | 2.2 to 2.3 |
  | deliriants 7, at 10, shut, somebody walking | 43.8 | 3.0 | 2.8 to 3.0 |
  | DMT 0, at 10, shut, its picture still coming up | 66.3 | 14.5 | 12.5 to 16.7 |
  | psilocybin 0, at 20, shut | not run | 2.0 | 2.1 |
  | psilocybin 0, at 10, open | 59.8 | 1.9 | 1.5 to 1.8 |
  | LSD 7, at 10, shut | not run | 6.9 | 6.7 to 7.1 |
  | psilocybin 9, at 10, shut | not run | 2.0 | 2.0 |
  | DMT 2, at 20, shut | not run | 26.4 | 26.5 to 27.7 |
  | LSD 0, at 10, open | 54.6 | 3.1 | 2.5 to 3.1 |
  | LSD 0, at 10, "Eyes closed" held from 8.5 to 11 | 34.4 | 5.4 | 5.3 to 5.5 |

  The test holds ketamine, the deliriants, DMT and the held button. DMT takes about two seconds a frame in software. The others are for the report.
- **The flash count** (`FlashCounter` of `web/lib/flash.js`, `worst.output.worstArea`, on the blocks of the frames drawn) is no more than 0.5 above today's. In the trial from second 6 to 24, today and after: LSD 1 and 1, ketamine 1 and 1, deliriants 1 and 1; psilocybin 1 (from 9 to 11 only) and 0.5; DMT 6 and 6 (from 9 to 16 only), over the limit both times.
- **Nothing else moves.** Against a copy of the code before, the canvas is the same to the byte: the deliriants with both lists at None, seconds 0 to 24; LSD with a come-up alone, 0 to 24; the deliriants on a scene of 30 seconds (`web/lib/test-clip.js` served with 720 frames), 4 to 24, and DMT on it, 8 to 12. The saved video of the opening scene with the deliriants is the same file to the byte. All held in the trial.
- **What a visitor does.** With the deliriants at 11 seconds: a move of the position to 5 is drawn at 15 seconds of the course, and one to 1 at 11 seconds with the eyes shut, each as a new session. Pause and play in a spell draw the same picture and go on by one frame. Another version is a new session at the same second. Compare held over the loop and let go gives the frame of its second in the course.
- **A cut at the loop,** LSD at version 0 and 0.5. On a scene whose second half is upside down no session is made at the loop, and the third frame after the loop's first changes by no more than 1.2 times the mean of the six frames before the loop (in the trial 72, 5.1, 2.8 and 2.7 levels, where those change by 2.6; at the cut in the middle of the scene 99, 3.4, 2.2).
- `node --test`, one file at a time, on `loop-join`, `come-up`, `video-loop`, `opening`, `test-clip-page`, `comfort`, `sound-closed-page`, `come-down`, `lost-graphics`, `prepare`, `flash-notice`, `keep-settings`, `camera` and `still-clip`. With the trial in place one test of these failed: in `come-up`, "the course runs over three loops of the test video" compares loop 2 with the Python's render at 5 seconds. At 15 seconds, `pythonAt(120, 0, 0, COURSE, 10 + 120 / FPS)`, it passes.
- `things.test.mjs` as well. Its chair counts its stretches by `info.shuts` and was read against this change, not run.
- The quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.
- **Look.** For each draft at version 0 a strip of the 30 seconds, a frame each half second, today's above and the new one below, and the two frames on either side of a loop at full size. Say what you see in them.

## Not in this order

- A course for a video whose lists are both at None. It still starts again at each loop, as it does today.
- A saved video that runs the whole course over several loops (not built).
- When the first blink comes in psilocybin and LSD (`first` in their drafts).
- The flash guard and its warnings.

## Report

The form in `.claude/agents/sn-builder.md`. `docs/reports/FX-100.md` holds the tables above with your own figures. The five strips are committed under `docs/reports/FX-100/`, each a JPEG under 400,000 bytes. Say that nobody has listened to the sound with the picture, and whether the milliseconds a frame changed.
