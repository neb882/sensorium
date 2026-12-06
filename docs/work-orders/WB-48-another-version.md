# WB-48: "Another version", a seed a visitor can change, kept in the link

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of how the page seeds its effects,
> then read by a reader the same day: its findings are written in. The owner agreed to the shape the same day (one
> visit is one version, each to be had again by its number, the first version unchanged). Not started: it follows
> WB-47, which changes some of the same lines.
> **2026-12-06:** for a builder. Page only. A small job: no report file. Your last message is the record.

**Branch:** `wb-48`, from the commit this order is on.

**Why.** The owner's word of 2026-12-06: "is there some code/system that we can build in order to ensure that no
single render is exactly the same (unless the seed is the same)? ... it seems like it would make a ton of sense for the
project based on how subjective, variable, and personal hallucinogenic experiences are." The main session's answer,
which this order is the first step of: every effect already draws its chance from a seed, and the page never changes
it. A seed belongs to a visit, not to a draw: one visit is one version, any version can be had again by its number,
and the version with no number stays exactly what the page draws today, because the tests, the rating sets and every
clip the owner has approved are that version. What varies with the seed today is where and when things fall (grain,
cells, blinks, the visits at the top of DMT, knocks and voices). Making the character vary is a later order.

## What it does

**A version number.** A whole number `v` from 0 to 2,147,483,647. 0 is "the first version": the page as it is today,
to the last pixel and the last sample of sound.

**One function makes every seed from it** (`web/lib/seed.js`): `versionSeed(version, position, name)`. With `version`
0 it is `defaultSeed(position, name)`, exactly. Otherwise it is a mix of that number with the version (whole-number
arithmetic as `defaultSeed` uses, `Math.imul` and shifts; the result from 0 to 2**31 - 1), so that two versions give
unrelated seeds to the same effect and one version gives unrelated seeds to two effects.

**Everything seeded takes it.** Every seed on the page is made in four places today (`web/lib/render.js` about lines
114 and 121, `web/lib/sound/render.js` about lines 115 and 251); effects take only the seed they are given, and there
is no `Math.random` under `web/`.

- The picture: `Session` (`web/lib/render.js` about line 108) gains a last parameter `version` (0 by default). Where a
  seed is not given it is `versionSeed(version, i, effect.name)` (about line 114), and the closed-eyes session's seeds
  are `versionSeed(version, i, 'closed ' + effect.name)` (about line 121). `renderer.render` (about lines 348 to 351)
  gains a last parameter `version` and hands it on.
- **A still is drawn by `api.renderParsed`** (`web/app.js` about line 564; `web/lib/api.js` about lines 55 to 77), not by
  `render` or `clip`: it takes `version` too, checked as `checkSeeds` checks a seed (a whole number from 0 to
  2**31 - 1, else a `ProfileError`). A video's frames go through `web/app.js` about line 379 and a saved video's
  through `web/lib/save-video.js` about line 629: both pass the page's version. The session's key (`web/app.js` about
  line 375) holds the version as well.
- The sound: `renderSound` (`web/lib/sound/render.js` about lines 232 and 251) takes `version` and seeds each effect
  by `versionSeed(version, i, name)` where no seed is given. The picture's blinks, which the sound follows, are found
  with the same version (`viewClosed` about line 115: `versionSeed(version, place, 'blinks')` where `blinksSeed` is not
  given), so the sound still dips when the picture's eyes shut. The version reaches it through the worker
  (`web/lib/sound/worker.js` about line 84, with what `web/lib/sound/player.js` sends it) and through a saved video's
  sound (`web/lib/save-video.js` about line 544). A change of version makes the sound again, as a change of profile
  does.
- `window.sensorium.render` and `.clip` (`web/lib/api.js`) take a `version` option beside `seeds`; a seed given in
  `seeds` still wins for its effect. `saveVideo` takes `version`, for its frames and its sound.
- **What a change of version does, in this order** (the button, "Back to the first version", and a link read by
  `readAndApply`, `web/app.js` about line 1313, which sets the version before `adopt()`: 0 where the link has no `v`, so
  a link with none pasted into an open page goes back to the first version): set the page's version; `forgetSave()`
  (about line 1688), so that a saved video of the old version is no longer offered; `dropSession()` (about line 533)
  and, for a video, `state.guard.jump()` as `startJump` does (about line 489), and not `resetGuard()`; `scheduleDraw()`
  (about line 778); `updateSound()` (about line 1067) with `soundSettings()` (about line 1007) carrying the version.
  The camera needs nothing more: its warm-up counts the clip's seconds and goes on.
- The rating page is not touched: its sets keep their own seeds.

**The button.** In `#stage-tools` (`web/index.html` about lines 33 to 37), after "Close your eyes": `#another`,
"Another version", built as its neighbours are (`class="ib"`, an `aria-label`, a `title` that names its key, an icon
drawn in the file, `<span class="words">`). Its key is `V` (`onKey`, `web/app.js` about line 1213, as `E` is there).
A press picks a new version from 1 to 2,147,483,647 with `crypto.getRandomValues`, never 0 and never the one in use.
[Choosing which version to show is not an effect drawing chance: every render is still fixed by its frames, profile,
intensity and version.] The button is always shown, and disabled while nothing is being drawn through a profile or
an effect. The About fold's list of keys (`web/index.html` about line 226) gains `V`.

**The line that says which.** Under the picture, beside `#what` and not inside it (`#what` is a paragraph cut to two
lines), just before `#seeing` (`web/index.html` about lines 114 to 115): `#version`, hidden for the first version. For
any other it holds the words "Version 1234567" in a span that is a polite live region, and after the span a button
`#first-version`, "Back to the first version".

**The link.** `writeLink` and `readLink` (`web/lib/settings.js` about lines 97 and 118) gain `v`: written only where the
version is not 0 (the parameter is 0 where a caller leaves it out, as the page's memory does), read only where it is
digits alone (`/^\d+$/`, so not `1e3`, `0x10`, ` 5` or `-1`) and from 0 to 2,147,483,647, and anything else is a
problem in the words the other parts use. "Copy link" therefore carries the version. The page's memory
(`sensorium.settings`) does not keep it: a new visit with no link is the first version. A copy of the page from before
this order ignores a whole link that holds `v`, as it does any part it does not know: say so in the README. [The owner decides later, after seeing sheets of versions, whether a
visit should start on a fresh one.]

**Saved files.** With the first version the names are as today (`sensorium.png`, `sensorium.jpg`, `sensorium.webm`:
tests pin them). With another, `sensorium-v1234567.png` and so on, so that a file says how to get its picture again.
The video's name is set where `offerSaved` sets its address (`web/app.js` about lines 1704 to 1711), from the version
taken at the press of Save and kept with the saved file (`state.saved`, about line 1761), and `forgetSave` puts the
plain name back. The picture's name (about line 2247) comes from the version the pixels on show were drawn with, kept
where `shownFrom` is set (about line 565): between a press of "Another version" and the redraw, the canvas still
holds the old version.

**The tool.** `tools/page_clip.mjs` takes `--version N` (0 by default; its list of numbers about line 57 and its usage
line about line 51), passes it to `saveVideo` and to the `sound` it builds (about lines 264 to 265), and prints it with
its other figures.

**Flashing** is counted on each save and each live frame as now. Nothing about the warning or the softening changes.

## Checks (page tests, in a new `web/tests/version.test.mjs` unless a file is named)

1. `versionSeed(0, i, name)` is `defaultSeed(i, name)` for 200 pairs. For versions 1, 2 and 2,147,483,647 every seed is
   a whole number from 0 to 2**31 - 1, and over 1,000 (version, place, name) triples no more than 2 seeds repeat.
2. **The first version is today's.** Every existing test passes untouched: no hash, no figure on record and no parity
   allowance moves. A link with `v=0` draws the same pixels as a link without `v`.
3. **Repeatable** (a guard of the hard rule: break the code once so that this fails, with nothing cached, and say what
   you broke). A test profile of strong `visual-noise`, `blinks` and one page-only effect, with a `closed` list, at
   version 5: the same frames drawn through two new sessions (`window.sensorium.clip` in the page) give the same
   pixels. And `renderSound`, imported in the test as `web/tests/sound.test.mjs` does, with a `sound` list of
   `tinnitus` (crackle) and `knocks` at version 5, gives the same samples twice.
4. **Versions differ.** The same at versions 5 and 6: the picture differs and the sound differs (more than 1e-3
   somewhere). The times of the blinks differ: work each version's out from `Schedule(versionSeed(v, place,
   'blinks'))`, as `web/tests/closed-eyes.test.mjs` (about lines 47 to 49) does for the first version. The closed
   picture differs: compare the two at each version's own fully-shut moment, not at one time.
5. **The sound follows the picture's blinks under a version.** With `auditory-suppression`'s `dip` set, at the first
   version from 1 up whose blinks (by `Schedule` and `closedness` of `web/effects/blinks.js`, about lines 38 and 77,
   with `versionSeed`) hold the view shut over seconds the first version's do not: the sound is turned down over those
   seconds and not over the first version's.
6. **A saved video is the version on screen.** With a profile of strong `visual-noise` (so that two versions differ by
   far more than the allowance), a frame of a video saved at version 5 is the frame `clip` draws at version 5 within
   the mean allowance `web/tests/save-video.test.mjs` uses (3 levels, about line 108), and differs from the first
   version's by more than three times it.
7. **The page**, with a profile that the seed changes, above intensity 0. A press of `#another` shows the line with a
   number that is not 0 and changes the canvas of a still; the test reads the number from the line and draws that
   version itself (`window.sensorium.render` with `version`): the canvas equals it. "Copy link" holds `v=` with that
   number; opening that link in a new page draws the same pixels; `V` does what the button does; "Back to the first
   version" hides the line and brings back the first version's pixels exactly; a link with no `v` pasted into the open
   page does the same; a reload with no link is the first version; `v=abc`, `v=-1` and `v=1e3` are refused with a
   line, as other bad parts are (`web/tests/keep-settings.test.mjs` shows how links are tested). After a press, a
   saved video offered before it is no longer offered.
8. Saved names: `sensorium.png` at the first version, `sensorium-v5.png` at version 5, and the same for a video. The
   tests that pin today's names (`camera.test.mjs` about line 162, `ui.test.mjs` about 281, `video.test.mjs` about 257,
   `save-panel.test.mjs` about 92 to 121) pass untouched.
9. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run again.
10. Pictures for the main session, in `docs/reports/WB-48/` (JPEG, each under 400,000 bytes, looked at by you first):
    frame 96 of the test video through the DMT draft at 1 and through the deliriant draft at 0.8, each at the first
    version and at versions 1 to 5, six tiles in a row with the number under each; and the page at 1280 by 800 and at
    390 by 844 with a version showing.

## Files

`web/lib/seed.js`, `web/lib/render.js`, `web/lib/api.js`, `web/lib/save-video.js`, `web/lib/sound/render.js`,
`web/lib/sound/worker.js`, `web/lib/sound/player.js`, `web/lib/settings.js`, `web/app.js`, `web/index.html`, the style
file, `tools/page_clip.mjs`, `web/tests/version.test.mjs` (new) and the link's tests if they need a case,
`web/README.md` (a short section "Versions", and the list of the link's parts), `docs/TESTS.md` (a row),
`docs/reports/WB-48/` (the pictures only). Do not edit a profile, an effect under `web/effects/`, `web/rate.js`,
`web/lib/sitting.js`, anything under `sensorium/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
