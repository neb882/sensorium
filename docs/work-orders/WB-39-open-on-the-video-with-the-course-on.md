# WB-39: the page opens on the test video, with the come-up and the come-down on

> **Status 2026-12-04:** done. On `main` at a4b4cc6 (CI green on 70582fe, the deploy passed, the published page opened as a
> returning visitor). Written by the main session at the owner's word of 2026-12-04: "Have the page open the video rendering as default,
> instead of the static image. Also, set come up and come down enabled by default".

**Why.** A first visit opens on the test video (WB-36). A later visit, one that kept its answer to the flash notice, opens on
the still sample picture (`web/app.js`, the end of the start-up: `loadPicture(... 'sample.png')`). The owner wants the video
on every visit. The course is already "Over the first third" and "Over the last third" by default (WB-38, `DEFAULT_RISE`,
`DEFAULT_FALL`), but only for a visitor with nothing remembered: a memory kept before WB-38 that had a come-up keeps a
come-down of None (`rememberedCourse`), and since every change of a setting writes the course again (`remember`), that None
can no longer be told from a choice. The owner's phone most likely shows it.

## Do

1. **Every visit opens on the test video,** as a first visit does, with what was remembered or linked put back first. Once the
   flash notice is answered (or at once, where the answer was kept) it plays, unless the device asks for reduced motion: then it
   waits on its first frame, drawn, for a press of Play. The sample picture is shown only where the test video cannot be made.
2. **The sound starts with the visitor's first press.** A browser holds sound back until a tap or a key: the first pointer press
   or key press anywhere on the page resumes it (`sound.resume()`), once.
3. **The course is on by default for everyone, once.** The memory gets a mark of its version of the course (for example
   `course: 2`). A memory without it gives both lists their defaults, whatever it holds; a memory with it keeps what was
   chosen, None included. A link still wins, and a link of before WB-38 still draws as it did.
4. **The tests keep their picture.** `openPage` (`web/tests/support.mjs`) opens the page on the still sample picture unless
   given `start: 'video'`, as it does for `flashing`, `tune` and `course`, so that the tests written for the still picture see
   it. How the page is told is part of the order: a documented address part such as `?still`, which any visitor may use, is
   preferred to a hook only the tests know.
5. **Tests.** A later visit opens on the test video and plays it; with reduced motion it waits drawn and paused; a memory
   without the mark gives a third up and a third down, and one with the mark and None keeps None; the first press resumes the
   sound. `docs/TESTS.md`, `web/README.md` ("What the page remembers", the course, the test video).

## What stays true

- Nothing plays behind the flash notice (FL-07).
- Intensity 0 is the input unchanged; the loudness guard holds the sound.
- What a visitor chose by hand after this change is kept.

## What was done

- `web/app.js`: the start-up opens on the test video on every visit, with the sample picture only where it cannot be made or
  where the tab's `sessionStorage` holds `sensorium.start` = `still`. `onAnswered` (was `onFirstAnswer`) starts the test video
  the page opened on once, where the answer is given or was kept, and not under reduced motion. `startSoundOnPress` asks for
  the sound from inside every press until it runs. `remember` writes `course: 2`, and `rememberedCourse` gives the defaults to a
  memory without it. `soundState().context` for the tests.
- Step 4 was done with a tab's key, not an address part: about a dozen tests visit the page again with their own address
  (`come-up`, `comfort`, `draw-size`, `extratools`, `guardtools`, `rate-frames`, `save-panel`, `ui`, `videotools`), which would
  drop `?still`, and Tune's key already lives in the tab the same way. `openPage` and the opener in `extratools.mjs` take
  `start` (`still` unless given `null`); `rememberCourse` writes the mark.
- Tests: `web/tests/opening.test.mjs` (new, five tests); `flash-notice.test.mjs` (a second visit opens on the test video and
  plays; with reduced motion the answered first visit waits on frame 0, drawn); `comfort.test.mjs` (the mark is kept). Each new
  check fails with its part of the page broken.
