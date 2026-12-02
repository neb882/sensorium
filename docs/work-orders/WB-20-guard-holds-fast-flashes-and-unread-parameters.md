# WB-20: the guard holds fast and large flashes, and a parameter the page does not draw is marked

> **Status 2026-12-02:** written, read by `sn-reader` (who modelled the guard in node with the real counter and swept
> it), and rewritten after the read. The orchestrator reads it before it is built. Asked for by the orchestrator on
> 2026-12-02 from a review of the whole project by a reviewer that did not build it.

Two parts on two branches (their files do not overlap but for `web/README.md` and `CLAUDE.md`, which the lane settles
at the merge):

- **Part A**, `wb-20a-guard-fast-flashes`, from `lane-page`: the guard. For a builder at high effort on the strongest
  model, since it touches the guard.
- **Part B**, `wb-20b-unread-parameters`, from `lane-page` once WB-16 is merged into it (both change `web/app.js`): the
  mark. For a builder on the smaller model.

**Budget:** one long sitting each. No download.

## Part A: the guard holds fast and large flashes

### Decides

Whether the page's live guard keeps what it shows at 3 flashes or fewer in any second, at the frame rates screens and
videos have and for swings of any size.

The reviewer of the whole project simulated `web/lib/guard.js` and `web/lib/flash.js` in node and found the worst
second shown with the guard at 2.5 to 3 at 24 frames a second, 3.5 at 30 (black to white), 4.5 at 60 and 7 at 120. The
lane's reader modelled it again with the real counter (flat input, luminance standing for the blend, a dark-first square
wave of size `s` with its dark end under 0.8; triples are `s` 0.163 / 0.5 / 1.0):

| Frame rate, source | Today's guard | Act at 2 flashes, `d` to 0 at once |
|---|---|---|
| 24, any rate | 2.5 | 2.0 to 2.5 |
| 30, 15 a second | 2.5 / 3.5 / 3.5 | 2.0 to 2.5 |
| 60, 30 a second | 3.5 / 4.5 / 4.5 | 2.0 to 2.5 |
| 120, 60 a second | 4.5 / 6.5 / 6.5 | 2.0 to 2.5 |

The cause is the fall: today `d` falls over `FALL` (0.1) seconds of frame time, which is 12 frames at 120 a second, and
while `d * s` is 0.1 or more each of those frames can be a swing. The reader's sweep (4 frame rates, 7 source rates, `s`
from 0.105 to 1.0, 5 phases, duties 0.25, 0.5 and 0.75, 14 seconds) found 2.5 at worst with the act line as it is
and `d` set to 0 at once. Acting sooner (on 3 swings, the lane's first idea) is not needed for that and is harmful: it
acts on `ketamine-draft` over WB-15's test video at 0.5 and at 1, since the test video's own worst block is 1.5 and an
effect that moves a swing by a frame adds it.

### Files

May touch: `web/lib/guard.js`; `web/tests/guardtools.mjs` (a made-up effect of step 1's sizes); `web/tests/guard*.test.mjs`
where the fall's figures change (the reader found `guard.test.mjs` about lines 50-56, 58-67, 108-117, 119-137, 166-174
and 356-373, and `guard-page.test.mjs` about lines 83, 132, 228, 232 and 258; say for each changed assertion what it
held before, what it holds now, and why); new test files and helpers in `web/tests/`; `web/README.md` (the section "The
flash guard" only); `CLAUDE.md` (the tests' table only); `docs/reports/WB-20a.md` and `docs/reports/WB-20a/`.

May not touch: `web/lib/flash.js` (the count is the Python's), `web/lib/render.js`, `web/lib/api.js`, `web/app.js`, any
effect module, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

### Do

1. **Measure first, in the browser,** through `clip(profile, { guard: true })`, 10 seconds at each frame rate 24, 30, 60
   and 120, sources at 2, 4, the frame rate's quarter and its half flashes a second, and three swing sizes, each a flat
   input of relative luminance `L` and a render that alternates between `L - s` and `L`, dark phase first:
   `(L, s)` = (0.214, 0.163) (the sRGB grey of 0.5 times 0.5 and 1, as `registerSquare` does today), (0.6, 0.5) and
   (1.0, 1.0) (black to white). Add to `guardtools.mjs` a made-up effect, marked `flicker`, whose dark phase is set by a
   parameter, and say how its numbers give those luminances. Count the drawn frames with `sensorium.flash.count` through
   a Python helper, as WB-10 did. Give the worst second without and with today's guard: the table "before" (the figures
   above are the reviewer's and the reader's models, to be replaced by the browser's).
2. **The change.** The act line stays: any one block has made `ACT_BLOCK` (2) flashes in the window, as now. On an act,
   `d` becomes 0 at once: the next frame drawn shows the input. There is no fall over time; `FALL` stays exported (the
   tests import it) with a comment that it no longer decides, or is removed with its imports, as the builder finds
   cleaner, and says. The act happens on a new frame's `finish`, as now, so a frame with a step of 0 (after a jump, at
   the start, after the second goes back) neither acts nor moves `d`, as now; test that a jump during a stretch at 0
   keeps it at 0 and that the first new frame after an act is drawn at 0 whatever its step. The climb, the calm and the
   stay are unchanged.
3. **The cut is itself a swing.** At an act the picture goes from the render to the input in one frame: a swing of up to
   the render's own swing, black to white for a source of that size, at most three times before the stay. It counts
   toward the 3, it enters the counter's `added` while `d` is 0 (which can hold the calm back by up to a second), and the
   README says so.
4. **Keep what the guard is for.** The test that a profile which does not flash gives the same bytes with the guard on
   and off keeps its meaning, and so does the test that a video flashing by itself is named and not blamed on the
   effects. Every profile of `web/profiles/` over WB-15's test video for 10 seconds at 24 a second, at intensity 0.5 and
   1 (`window.sensorium.testFrame`), acts never: assert it.
5. **What it holds.** `web/README.md`, "What it holds, measured", is written again from the measures, one table for each
   frame rate with the swing sizes as columns, and says what is not measured (other sizes, waves that are not square,
   saturated red) and that the cut at an act is one swing.

### Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking the
code it covers (a fall over time again, `d` to 0.5 at an act, a step-0 frame that acts), and the report lists each break
and what caught it. The tables "before" and "after" are in the report.

- At each of the four frame rates, three sizes and four source rates, with the guard, the worst second of the drawn
  frames is 3 or under (`sensorium.flash.count`), asserted; and 2.5 or under where the measures give it, reported.
- The guard's existing tests pass, each changed assertion said for in the report.
- Every profile in `web/profiles/` over the test video: no act, asserted.

Flashing: the made-up effects flash by design. They are only counted, never shown to a person; say so.

## Part B: a parameter the page does not draw is marked

### Decides

Whether a profile that sets a parameter the page does not draw is marked as the page marks a profile that needs an effect
it lacks. `widen` was listed in `web/effects.json` while `web/effects/magnification.js` ignored it, and a profile setting
it would have been drawn wrongly with no mark (WB-19 drew it). Today every parameter in `web/effects.json` is read by its
module (the reader checked), so nothing in `web/profiles/` is marked; the made-up case below is the test. When FX-17
(not on this branch yet) adds parameters to `visual-acuity-suppression`, they will be marked until ported.

### Files

May touch: every module in `web/effects/` (only to add the field of step 1); `web/lib/profile.js` (the check, beside the
check for a missing effect); `web/app.js` (the mark and the disabled sliders); new test files and helpers in
`web/tests/`, including a new helper, or an extension of `extratools.opener`, that edits an existing entry of the page's
copy of `effects.json` (today `opener` only appends entries); `web/tests/ui.test.mjs` and `web/tests/phone.test.mjs` only
where the new words change what they read (about `ui.test.mjs:353` and `phone.test.mjs:110` match the old words);
`web/README.md` (the section on effects and "Adding an effect"); `CLAUDE.md` (the tests' table only);
`docs/reports/WB-20b.md` and `docs/reports/WB-20b/`.

May not touch: any module's shader or arithmetic, `web/lib/guard.js`, `web/lib/flash.js`, `web/lib/render.js`,
`web/effects.json`, anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

### Do

1. **Each module says what it draws.** Every module listed in `web/effects/index.js` has a field `draws`, the names of
   the parameters it reads, in the order of `web/effects.json`. A module without `draws` (one registered by a test
   through `window.sensorium.register`, such as `test-square`) is taken to draw every parameter.
2. **The check,** in `parseProfile`'s page check beside the one for a missing effect (`web/lib/profile.js`, about line
   160), so that `render` and `clip` refuse such a profile as they refuse one that needs a missing effect; `api.values`
   is unchanged and keeps working for every profile. A profile is refused when it sets, for an effect the page has, a
   parameter not in that module's `draws` away from its default: a curve with any point not at the default, or a wave
   on it whose depth curve has any point above 0. A parameter at its default or not given passes.
3. **The mark.** In the profile list such a profile is marked as one needing a missing effect is (disabled, with a title
   saying why); a file of such a profile is refused with words naming the effect and the parameter. Words of their own,
   not the missing effect's: "needs a setting this page does not draw yet: <effect title>, <parameter>". A slider for a
   parameter the module does not draw, for a single effect or in a profile, is disabled, with words saying the page does
   not draw it yet.
4. **The test that holds it.** A test (it can run in node: `web/effects/index.js` imports cleanly) reads
   `web/effects.json` and every module, and fails when an effect with a module lists a parameter not in its `draws`, when
   `draws` names a parameter `effects.json` does not have, or when `draws` is not in `effects.json`'s order.
5. **The test that holds `draws` honest.** For each effect and each parameter in `draws`, two renders differ somewhere:
   - for a parameter that is not a strength: every strength parameter at the top of its range, the parameter at its
     default against the end of its range farther from the default (and, if those do not differ, the other end);
   - for a strength parameter: its default against its top, with the other strength parameters at the top;
   - companion settings where a parameter shows only with another: `brightness-alteration` `period` with `swell` 1;
     `chromatic-aberration` `angle` with `outward` 0; `visual-noise` `size` on a picture at least 360 pixels high (on
     `scene`'s 192 rows every size gives one-pixel cells); add any other the builder finds, each with its reason;
   - time: every render at 0.25 seconds; `nystagmus` `rate` at its top, 2 (at its low end the place equals the
     default's at 0.25 seconds);
   - memory: `tracers` `persistence` on frames of a clip that moves (`testFrame(i)` at `i / 24`, several frames), never a
     still repeated.
   No parameter is left out with a reason: leaving one out would hide exactly a module that stops reading it.

### Done when

`npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by breaking the
code it covers (a `draws` missing a parameter, a `draws` naming a parameter the module ignores, `draws` out of order, a
module that stops reading `period`, `angle`, `size` and one other parameter), and the report lists each break and what
caught it.

- A profile written at test time that sets a parameter added to the page's copy of `effects.json` (and so not in its
  module's `draws`) is marked in the list, refused as a file with its words, and refused by `window.sensorium.render`;
  the same profile with that parameter at its default is not; a wave on it with depth 0 everywhere is not.
- A profile setting `test-square`'s `depth` (a registered module without `draws`) is not marked.
- Every profile in `web/profiles/` is unmarked today.
- At phone widths the words fit (`phone.test.mjs`'s rules); no console errors; no request leaves the page.

Flashing: nothing here changes what is drawn. Say so.

## Report

`docs/reports/WB-20a.md` and `docs/reports/WB-20b.md`, each on its branch, in the builder's fixed form with the full
tables.
