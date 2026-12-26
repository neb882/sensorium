# WB-75: a new picture brings a new version

> **Status 2026-12-26:** written, not started.

**Branch:** `wb-75`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. Built to last.

## Why

A visitor who puts in a second photo of their own gets the same film again. On DMT the picture is gone from about second 6 to second 20, and what is seen there depends on the version alone: frames at 12 and 17 seconds were the same picture over a shop and over a car park. It looks like a fault. `loadPicture` and `show` in `web/app.js` never touch the version.

The owner asked that no two renders be the same unless the seed is (2026-12-06), and for a new version with each visit (2026-12-23). `docs/PROGRESS.json` says what follows from it since 2026-12-26: a new picture is dealt a new version, unless the visitor chose the one in use.

## The rule

- **A version nobody chose is dealt anew** when the visitor puts another picture or video of their own in, chooses another of the page's scenes, or turns the camera on.
- **A version that was chosen stays.** It was chosen where it came with a link or with a settings file that carries one, where "Another version" or "Back to the one before" was pressed, or where a picture or a video was saved with it, since the file's name holds the number. A visitor who likes a version and puts their own photo into it must get that version.
- Nothing else deals one: a change of substance, of intensity, of size, a graphics loss, a file that fails to open, the picture put back after a loss or after the camera is turned off, a loop, Compare.
- The new number is drawn as "Another version" draws its own (`crypto.getRandomValues`, never 0, never the one in use), and before the first frame of the new picture, so that no frame of the new picture is drawn in the old version and the picture is not drawn twice.
- The line under the profile's words stays hidden, as at the opening of a visit: nothing was pressed. "Back to the one before" does not lead to a version that was dealt so. The hash on the address and the page's memory go on as they are.
- A saved picture or video is named for the version it was drawn with, as now.
- The sound is made once, for the new version, and not twice.

## Done when

| Check | How it is held |
|---|---|
| Two photos one after the other: two versions, neither 0 | a page test, by `#app`'s `data-version` |
| The same through a drop, a paste where the page takes one, a scene button and the camera | the same test, a case each |
| After "Another version", after "Back", after a link with `v`, after a link with none, after a settings file that carries one, and after a save: the version stays through two pictures | a case each |
| None of the "nothing else" list deals one | a case each for: a substance, a file that is no picture, the camera off, a graphics loss (`lost-graphics` has the way to make one) |
| The first frame drawn of the new picture is in the new version, and nothing of it is drawn before | count the draws and their version, as `version.test.mjs` does |
| The sound of a video is made once for a new video | count the worker's jobs, as the sound tests do |
| Every other test on the page still opens on the version it asks for | the tests make a visit open on version 0 (`openAtVersion` in `web/tests/support.mjs`) and then load pictures of their own. That visit's version counts as chosen, by the way the tests set it. Say how you did it. **No test may start to pass because its version changed under it** |
| The documents | `docs/page/versions.md`, and the sentence in the About panel or `web/README.md` if either says that a visit is one version |

Break the code each new test covers and say which test failed. A machine six times slower than yours must pass each new test (`docs/page/tests.md`). Use a light profile, not a draft.

May touch: `web/app.js`, `web/lib/` where the version is kept, `web/tests/`, the documents named. Not: any profile, effect or the rating page.

## Report

`docs/reports/WB-75.md`, half a page: the rule as built, each check, what a visitor sees, and anything in the rule you found awkward. Push once and read the CI run.
