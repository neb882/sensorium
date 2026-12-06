# FX-47: closed eyes, a list of what is seen behind the eyelids

> **Status 2026-12-06:** written by the main session, then read by a reader the same day: its findings are written
> in, and the design is the simpler one it proposed (one measure of how shut the view is, one mix, a second small
> session for the closed picture). Done 2026-12-06: merged into the
> session branch at af3e772. The builder's last message is the record, with `docs/reports/FX-47.md`.
> **2026-12-06:** for a builder. Page only (a prototype by HK-02's rule): no Python render of it.

**Branch:** `fx-47`, from the commit this order is on.

**Why.** The owner's pick of 2026-12-06 (`docs/PLAN.md`, "The owner's picks of 2026-12-06"), with the owner's word of
the same day: "maybe include intermittent blinking/closed eyes in the profiles". The page can only change a picture
it is given, and several kept references show what is seen with the eyes shut: the eyes-closed clips of videos 6 and
7 (geometry drawn from nothing, fixed to the screen, `docs/REFERENCES.md` lines 573 to 612) and the blinks of video 5
into a closed-eye collage and back (`docs/exchange/004-deliriant-compilation.reply.md`): described. Today a blink of
the `blinks` effect closes to black and shows nothing there.

This order builds the machinery. It changes no draft: the main session writes each draft's list afterwards, looking
at frames.

## What a profile may say

A new top-level key, `closed`, may be left out. A profile without it never builds the closed picture and never runs
the mix: its frames are as today.

```json
"closed": {
  "light": [[0, 0.02], [1, 0.05]],
  "arrive": 0.6,
  "effects": [ { "effect": "geometry", "standing": "guessed", "source": "...", "params": { } } ]
}
```

| Key | What it holds |
|---|---|
| `effects` | A list in the same shape as the profile's `effects` (curves, waves, `hears`), drawn in order over the field. Needed, and may be empty. A page-only effect in it makes the profile page only, as in `effects`. |
| `light` | The field behind the eyelids: one flat grey, sRGB-encoded, 0 to 0.25, a number or a curve over intensity (a plain range check: it is not a parameter of an effect, so `checkCurve` and `_curve` need a range given by hand). Left out, 0.03. [A flat field that is not pure black lets the grain and the geometry's plain lines, which take their light from the picture, show dimly: video 6's first level is dim shapes in the dark.] |
| `arrive` | Seconds from the moment the view is fully shut until what is behind the eyelids is fully there, 0 to 5, one number. Left out, 0.6. At 0 it is there at once. [A short blink shows almost nothing; a longer spell shows the list.] |

Every figure is guessed.

## How it is drawn

**The closed picture.** A second `Session` of its own, held by the main one, built from `closed.effects` at the
frame's size. Its input is a flat picture of the field's grey for this frame (`light` at the frame's intensity). Its
values come from a new function beside `profileValues` (`web/lib/profile.js`), made the same way from the same
arguments (the intensity after the come-up and come-down, the frame's seconds, what the sound is heard to do), with
steady parameters read as `profileValues` reads them. Its seeds are `defaultSeed(i, 'closed ' + name)`
(`web/lib/seed.js`), so that the same effect at the same place in both lists does not draw the same field, and so
that changing one list does not move the other. The rating sets carry no seeds for it (`web/lib/sitting.js` line 119
holds a set's seeds to the length of `effects`): the defaults apply.

**How shut the view is.** Two numbers a frame, `p` and `w`, each from 0 to 1.

- **The profile's own blinks.** Where the main list's first active `blinks` holds the view shut, `c` is how closed
  it holds it (its closedness times its `closed` strength, from the frame's exact values, not from `viewClosed`'s
  samples) and `e` is the seconds since that blink became fully shut (0 before then). The `blinks` instance hands
  both out by a new method that the Session calls (`web/effects/blinks.js` keeps its `Schedule` inside the instance,
  about line 117). Then `w_b = c * smooth(e / arrive)`, with `smooth` the smooth step from 0 to 1 and `smooth` taken
  as 1 where `arrive` is 0. It is a pure function of the frame's seconds: a frame drawn twice, or out of order, is
  the same. While a blink opens, `c` falls and `w_b` falls with it.
- **The visitor's button** (live play only; a saved video and a rating clip never get it). `p` climbs from 0 to 1
  over 0.25 seconds of wall time after a press and falls to 0 over 0.25 seconds after a release. `e_p` is the wall
  seconds since `p` last reached 1 while held, and holds its value after a release. `w_p = p * smooth(e_p /
  arrive)`. A press while `p` is falling climbs from where `p` is, and `e_p` starts again from 0 when `p` reaches 1.
- `w = max(w_b, w_p)`.

**The frame** is `mix(mix(open, field, p), closedPicture, w)`, where `open` is the main chain's result (with any
blink's darkness already in it) and `field` the flat grey. It is one pass, run before the guard's blend, the
darkness of a come-down by black (`dark`), the count and the read-back, and it mixes in the same space the guard's
blend mixes in (say which in the report). With `p` and `w` both 0 neither the closed picture nor the pass is drawn.

- So a blink with a list behind it goes black as today, then the closed picture comes up out of the black over
  `arrive` seconds, and leaves as the lids open.
- The button takes the scene to the field over 0.25 seconds whatever the profile, then brings the list up. The
  scene is never seen through eyes held closed.
- The first blink of a clip is placed so that 0 seconds is the end of its shut (`sensorium/effects/blinks.py`,
  lines 14 to 15), so at 0 seconds `e` is `shut`: a clip of a profile with blinks and a list opens on the closed
  picture, at `c * smooth(shut / arrive)`. That is meant. A still picture with no button held is drawn at 0 seconds
  as today, and so shows it too where its profile has both: say in the report what the test profile's still shows.
- **Every effect off.** `Session.frame` returns early when every effect is off and `dark` is 0 (`web/lib/render.js`
  lines 122 to 132). With `p` above 0 it does not: the button works at intensity 0 and with no profile. That is the
  visitor's own act; with the button not held, intensity 0 is the input unchanged, as the rule says.
- **Reduce flashing.** Where the guard's blend softens toward the input (`damp` below 1), its input is the input
  mixed toward the field by `max(p, w)`, in the same space, so that softening does not bring the scene back through
  closed eyes. The count is of the frame as shown, as now.
- **The closed picture's clock.** With the button not held it is the frame's seconds. While `p` is above 0 it is the
  wall seconds since the page loaded, whether a video plays, is paused, or a still is shown, and the closed
  effects are told the frame is not a repeat (`repeat: false`), so that they move. A press during one of the
  profile's own spells so changes the clock once; that jump is accepted.

**Where it lives.**

- `Session`'s constructor (`web/lib/render.js` line 73) gains a last argument, `closed`: the parsed `closed` of the
  profile, or nothing. `frame`'s options gain `closedValues` (the list's values for this frame), `light` (the
  field's grey for this frame) and `eyes` (`{ p, since, seconds }` from the page's button: `since` is `e_p`,
  `seconds` the closed picture's clock; left out everywhere but live play). `arrive` comes with `closed`.
- The five places that build a Session pass it: `renderer.render` (`render.js` line 207), `clip` (`web/lib/api.js`
  line 130), `renderClipFrame` (`web/app.js` line 336), `web/lib/save-video.js` line 599, and the rating page
  through `clip`. Each place that works out a frame's values works out `closedValues` and `light` beside them. So
  the page's live draw, Save video and the rating page all draw a profile's own spells the same way.
- **A still while the button is held.** A still draws through `api.renderParsed` (`web/app.js` about line 515),
  which builds a new Session each call. While `p` is above 0 the page redraws it every animation frame with the
  open chain at 0 seconds as today and the closed picture on its own clock. An effect of the closed list that keeps
  memory between frames does not keep it over a still (a new Session a draw): accepted, say so in `docs/PROFILES.md`.
  A paused video redraws the same way while `p` is above 0. The redraw that a paused frame gets when a hearing
  effect is in `effects` (`web/app.js` about line 1993) counts the closed list's effects too.
- **The button.** `#closed-eyes` in `#stage-tools` (`web/index.html` line 33), beside "Hold to compare": a toggle
  (`aria-pressed`), "Close your eyes" and "Open your eyes", with the key E (not while the flashing question is up:
  `onKey`, `web/app.js` about line 1108, returns early there, and the button cannot be reached then either). It is
  not kept in a link or in memory. It stays as it is across a change of profile, a new picture, a jump in a video
  and a dropped session; the closed picture is then that of the new profile. With a profile that has no `closed`
  key, or none, it shows the flat field at 0.03.
- **Longer spells.** `blinks` gains nothing but a wider `shut`: its top goes from 3 to 12 seconds, in the Python
  effect and so in `web/effects.json` (written by its command). No default changes and no hash moves (the one
  `shut` off its default in a test, `web/tests/come-down.test.mjs` line 72, stays in range).
- **The loaders.** Both refuse an unknown top-level key today (`sensorium/profile.py` about line 400,
  `web/lib/profile.js` about line 258): both accept `closed`, check it as they check `effects`, and check `light`
  and `arrive` in their ranges. The Python `Profile` and the page's parsed profile gain a `closed` field. `sensorium
  check` names `closed eyes` among what is page only (`sensorium/cli.py` about line 377) for a profile that has the
  key. The Python render ignores it: a blink is black there. `docs/PROFILES.md` gains a section, "Closed eyes".

## Checks

Page tests in a new `web/tests/closed-eyes.test.mjs`; the test profiles are made in the tests and written to no
file under `tests/profiles/` (every file there needs hashes in `tests/golden/`). The test profile: `blinks` with
`closed` 1, `shut` 2 and `lids` 1, and a `closed` list of `visual-noise` and `visual-haze` on a field of 0.05, with
`arrive` 0.5.

1. A profile with no `closed` key builds no second Session and runs no mix pass (hold it by a count the test can
   read, such as the passes drawn), and every existing page test passes unchanged: they hold the page to the Python
   render.
2. The test profile over a bright chart, at times worked out from the blink's own schedule:
   - open (between blinks) the frame equals the same profile without `closed`, exactly;
   - at the first frame where the view is fully shut (`e` 0) it equals the profile without `closed` too (black);
   - at `e` of 0.25 seconds it lies between black and the closed picture;
   - at `e` of 1 second it equals the closed picture alone within 2 levels: a render of the `closed` list as a plain
     profile over a flat picture of the field, given the seeds `defaultSeed(i, 'closed ' + name)`.
3. A frame at a time inside a spell is the same drawn first, drawn again and drawn after a later frame.
4. Seeds: adding an effect at the end of `effects` leaves the closed picture's bytes as they were, and the same
   `visual-noise` at place 0 of both lists draws two different fields.
5. The button, over a video with a profile that has no blinks: 0.3 seconds after the press no pixel differs from
   the field by more than 2 levels (the scene is gone); once `arrive` has passed the frame equals the closed picture
   as in check 2; after a release and 0.3 seconds it is the open picture again. On a still, two frames a second
   apart differ while held, and the open still afterwards equals the still before the press, exactly. At intensity 0
   the button still takes the picture to the field.
6. Reduce flashing with the button held over an input that flashes (the guard is seen to act: `damp` below 1 in
   some frame): no frame's brightest pixel is above the closed picture's brightest by more than 2 levels.
7. A saved video of the test profile holds the closed picture in its spell: one decoded frame at `e` of 1 second
   within the save tests' allowance (a mean of 3 levels, `web/tests/save-video.test.mjs` about line 108).
8. The loaders, in Python (the profile written to `tmp_path`) and in the page: `closed` with an unknown key, an
   effect that does not exist, `light` out of range and `arrive` out of range are each refused with a message that
   names the place; a profile with the key loads, and `check` prints `closed eyes` among what is page only.
9. The quick tests of `CLAUDE.md`, `tests/test_web_manifest.py` after writing `web/effects.json`; CI on your head,
   the whole run, read by you. A failed job is not run again.
10. Pictures for the main session in `docs/reports/FX-47/` (JPEG, each under 400,000 bytes), looked at by you first:
    a strip of eight frames across one spell of the test profile on the test video (open, closing, shut, the list
    arriving, there, opening), and the page at 1280 by 800 with the button held on the DMT draft (the field alone).

## Not in this order

- Any draft under `web/profiles/` or `docs/drafts/`, and the rating sets.
- Any change to what `blinks` draws, beyond the range of `shut` and the method that hands out `c` and `e`.
- The sound: what a blink already does to it stays, and the button changes no sound.

## Files

`web/lib/render.js`, `web/lib/api.js`, `web/lib/profile.js`, `web/effects/blinks.js`, `web/app.js` and
`web/index.html` (the button, the still's redraw, the draw's options), `web/lib/save-video.js` where it builds its
session and works out a frame's values, `sensorium/profile.py`, `sensorium/cli.py`, `sensorium/effects/blinks.py`
(the range), `web/effects.json` by its command, the tests, `docs/PROFILES.md`, `docs/EFFECTS.md` (a line under
`blinks`), `web/README.md`, `docs/TESTS.md`, `docs/reports/FX-47.md`.

Two other builders are at work at the same time. One adds a fold inside `#what` under the picture (WB-45). One adds
a tick box to the Save panel and, in `drawAll` of `save-video.js`, changes the lines after `counter.push` (WB-46):
keep your change there to the building of the session and the call `session.frame(...)`. Do not edit `CLAUDE.md`,
`docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
