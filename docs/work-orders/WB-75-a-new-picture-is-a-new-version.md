# WB-75: a new picture brings a new version

> **Status 2026-12-26:** done and merged (`docs/reports/WB-75.md`).

**Branch:** `wb-75`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Built to last.

## Why

A visitor who puts in a second photo of their own gets the same film again. On DMT the picture is gone from about second 6 to second 20, and what is seen there depends on the version alone: frames at 12 and 17 seconds were the same picture over a shop and over a car park. It looks like a fault. `loadPicture` and `show` in `web/app.js` never touch the version.

The owner asked that no two renders be the same unless the seed is (2026-12-06), and for a new version with each visit (2026-12-23). `docs/PROGRESS.json` says what follows from it.

## The rule

- **A version nobody chose is dealt anew** when a picture or video of the visitor's own opens, by a file or a drop, the same file again too; when they press a scene of the page other than the one on show; and when the camera comes on.
- **A version that was chosen stays.** It is chosen by "Another version", by "Back to the one before" and by a link that was applied, one with no `v` too. Nothing else chooses one. A save or "Copy link" does not: photo, save, next photo would give the same film again, which is the fault above, and the visitor would not see why.
- **Version 0 is never dealt away.** It is the profile as written, and a visit draws it by itself once in 2,147,483,648 times. So every test that opens on it (`openAtVersion` in `web/tests/support.mjs`) goes on as it is.
- Nothing else deals one: the scene on show pressed again (it starts over), a change of substance, of intensity or of size, a graphics loss, a file that fails to open, the picture put back when the camera goes off, stops by itself or fails to flip, a loop, Compare, "Copy link", and a settings file (it carries no version).
- **What the page remembers of the last visit chooses nothing.** `applyRemembered` goes through the link's own function (`readAndApply(..., true)`), which also reads `state.version` before it waits for a file and writes it back after: a picture put in meanwhile must keep what it was dealt.
- The new number is drawn as "Another version" draws its own (`crypto.getRandomValues`, never 0, never the one in use). The profile is taken from the file again under it, as `setVersion` does, so that its spreads and choices are the new version's too. All of it before the first frame of the new picture: none is drawn in the old version, and none is drawn twice.
- The line under the profile's words stays hidden, as at the opening of a visit: nothing was pressed. Dealing adds nothing to the list that "Back to the one before" goes through. After "Another version" on a dealt version, "Back" returns to that one, and it then counts as chosen.
- A saved picture or video is named for the version it was drawn with, as now. The sound is made once, for the new version.

## Done when

Each case below opens the page with `{ version: null }`, since on version 0 it would pass whatever the code does. A test that stands in for chance gives a different number at each call.

| Check | How it is held |
|---|---|
| Two photos one after the other: two versions, neither 0 | a page test, by `#app`'s `data-version` |
| The version is the drawn one and not a number on the page alone | with a light profile that has a spread and a choice: the second photo's canvas is byte for byte what `window.sensorium.render` draws of it at that version |
| The same for a video, a drop, a scene button and the camera | a case each. The page takes no pasted picture: add none |
| After "Another version", after "Back", after a link with `v` and after one without: the version stays through two pictures | a case each |
| A second visit with a remembered substance, then two photos: two versions | a case |
| None of the "nothing else" list deals one | a case each for: the scene on show pressed again, a substance, a file that is no picture, a save, a graphics loss (`lost-graphics` has the way to make one), and the camera off, once after a file of the visitor's and once after a scene (`stopCamera` puts these back through `loadPicture` and `loadTestVideo`, which must not deal then) |
| The first frame of the new picture is in the new version, and nothing of it is drawn before | put the version of each draw on the canvas beside `data-draws`, and watch both |
| The sound of a video is made once for a new video | count the worker's jobs, as the sound tests do |
| No test on the page starts to pass because its version changed under it | nothing in `web/tests/support.mjs` changes, and the whole suite passes |
| The documents | `docs/page/versions.md`: its first sentence, "goes back one version a press, to the one the visit opened on", and the sentence that chance enters in two places, which is also a comment in `web/app.js`. `docs/PROGRESS.json` is changed already |

Break the code each new test covers and say which test failed. A machine six times slower than yours must pass each new test (`docs/page/tests.md`). Use a light profile, not a draft.

May touch: `web/app.js`, `web/lib/` where the version is kept, `web/tests/`, the documents named. Not: any profile, effect or the rating page.

## Report

`docs/reports/WB-75.md`, half a page: the rule as built, each check, what a visitor sees, and anything in the rule you found awkward. Push once and read the CI run.
