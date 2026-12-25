# The page: closed eyes

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Closed eyes

FX-47. A profile's `closed` list (`docs/PROFILES.md`, "Closed eyes") is what is seen behind the eyelids. The page draws it; the
Python does not (a prototype by HK-02's rule).

- **The closed picture.** `Session` (`lib/render.js`) takes the profile's parsed `closed` as its last argument and builds a
  second `Session` of its own from `closed.effects`, seeded by `defaultSeed(i, 'closed ' + name)`. Its input is a flat 8-bit
  picture of the field's grey (`light` at the frame's intensity, to the nearest level). Its values come from `closedValues` of
  `lib/profile.js`, made as `profileValues` makes them (no slider moves them), and the grey from `closedLight`. A profile
  without the key builds no second session (`closedCounts.sessions` does not move).
- **The same place behind the eyelids** (FX-50). Each effect of the closed list whose name the open list has is told, in its
  frame's `info`, a `placeSeed`: the seed of the first effect of that name in the open list (`seeds?.[i] ?? versionSeed(version,
  i, name)`, worked out by `closedPlaceSeeds` of `lib/render.js`). Geometry's `placeAt` draws its places from it, so with the
  same `places` curve and `visits` in both lists the closed geometry stays at the open view's place, stay for stay, in the closed
  list's own colours (its looks stay on its own seed). Since FX-57 it has the open view's world too, so its stays and its kinds
  of change are the open view's, while it keeps its own looks and not the world's. The open view's pixels do not change. With the visitor's
  button down the closed picture's clock is the time the eyes have been shut, and it is still told how long the top has lasted
  (`sinceTop`, `topLasts`; `closedInfoOf` of `lib/render.js`), so its place is the open view's stay there too. Until 2026-12-06 it
  was told neither, and a press at the top showed another stay. One limit: a visitor who fixes `places` or `visits` under Tune
  changes only the open list.
- **What the closed list is told** (FX-91). Beside the frame's info each effect of the list gets `scene`, the frame that came in, as
  a texture (its `input` and `source` stay the field's grey); `spell`, the number of this closing of the eyes; and `shutFor`, the
  seconds since they were shut, which goes on while they open and linger (`behindOf` of `lib/render.js`). For a blink both come
  from the blinks' own schedule. For the button the spell is `PRESSED` (1,000,000) and `eyes.press`, the number of the press from 0,
  which the caller counts: `app.js` does, and a press let go before the eyes were shut showed nothing and gives its number to the
  next. `window.sensorium.render` takes 0 where `eyes` has no `press`, so that the same call gives the same picture whatever was
  drawn before it. `eyeLine` (FX-93) is how far down the frame the open view's people have their eyes, where the open list has `apparitions`.
- **What loads** (FX-91). A module may say `ready`, a promise that is done when what it loads has come or failed;
  `internal-hallucination` gives each photograph 20 seconds. `picturesReady` of `lib/render.js` waits for those of the main list and of the `closed` list, or
  until an AbortSignal it is given is aborted. A saved video waits so, and Stop ends the wait. `window.sensorium.render` does, for the `closed` list when it is
  given `eyes`. A clip of `window.sensorium.clip` has `ready({ signal })`, and the rating page waits for it before the first frame of its
  two sides and of its counts. `tools/page_clip.mjs` draws through the save. A frame that plays waits for nothing: a stretch that begins
  before its photograph has come goes on in the place before it to its end, over a still picture too. A draw that waited is told so
  (`waited`) and takes no notice of such a stretch.
- **How shut the view is.** Two numbers a frame. `w_b = c * s(e / arrive)` from the main list's first active `blinks`, whose
  instance hands out `c` (its closedness times `closed`) and `e` (the seconds since the blink became fully shut) by its `view`
  method, from the frame's own values and seconds: a frame drawn twice, or out of order, is the same. `p` and `w_p = p *
  s(e_p / arrive)` come from the visitor's button. `w` is the larger of `w_b` and `w_p`.
- **The frame** is `mix(mix(open, field, p), closedPicture, w)`, one pass (the program `closed-eyes`, `closedCounts.mixes`)
  after the effects and before the guard's blend, the darkness of a come-down by way of black, the count and the read-back. It
  mixes on the sRGB-encoded numbers, each picture held to 0 to 1 first, the space the guard's blend mixes in. With `p` and `w`
  both 0 neither the closed picture nor the pass is drawn.
- **The view that stays** (FX-101, `after-images` in the `closed` list, `effects/after-images.js`). What a visitor sees, in order: the
  lids or the button uncover the after-image as they come down; once they meet it is there alone, over the dim light through
  the lids; from then the closed picture comes, in the dark parts of the view first; that light is gone in the second half
  of `stays`, the bright parts leave last, and at `stays` nothing is left. The module says `under: true`, so the closed session passes
  it by (`passes`), and `Session.frame` calls it in place of the pass `closed-eyes`.
  - The view is taken once, in the first frame with the lids or the button on the way down: what the first active `blinks` is given,
    or the last output of the list where there is none. So it has every effect and no lids. Three small copies, each more blurred than the last, and one
    texel of its brightest light are kept until the eyes are open (`underOf`), or the session is given up. A video goes on
    behind the lids and changes nothing of it.
  - Nothing is laid on what a lid does not cover yet: the strip still seen as they come down is the open picture's own.
  - It is taken anew only for a new closing of the eyes. A blink and a press that overlap are one, whichever began first. With the button
    held, a move in the video, another version or another substance takes the view of the new place: the eyes are shut on that.
  - Another drawing size (Auto's too) and a loss of the graphics are no new place, and no view the visitor did not see is taken for them. At another
    size the held view is handed to the next session (`Session.leave` and `goOn`). After a loss it is gone, so the plain closed picture
    shows until the eyes shut again.
  - "Save picture" draws with a session of its own, so the file has the
    after-image of the view as it stands, without the few pixels of drift since the lids came down. A session made when it is over takes nothing.
  - Each pixel waits by its own number of seconds, at most `stays - arrive`, and its weight is never above `w`. As the eyes open the wait goes
    with them, so that the linger is what it is without the effect.
  - Under a course that runs over several loops of a video a spell goes on over the loop, and so does the view that is held (FX-100). Where no
    such course runs, the video going round gives up the session, and the view with it: a spell cut there takes the view of its new
    first frame. With the button held past `stays` nothing of it comes back, since the button's own seconds go on.
  - A pause inside a blink opens the eyes and drops the view, and Play then takes a new one with the lids shut already.
  - Not drawn: at intensity 0, with the eyes open, and in the camera's warm-up. In an open list, and as the page makes ready, the effect draws
    the after-image of its own input. The closed sound does not wait, so it leads the forms by up to about a second in bright parts.
  - Held by `tests/after-images.test.mjs`.
- **The linger** (WB-50, the profile's `closed.linger`, 0 when left out). A third number, `L`, keeps the closed picture drawn
  after the eyes open, and the same pass then takes each pixel to `mix(out, max(out, closed), L * (1 - lum(open)))`, `lum` the
  Rec. 709 weights on the open scene's sRGB-encoded numbers. From a blink, `blinks`' `view(values, info, linger)` hands out `a`,
  the seconds since the lids began to open, `c0`, the blink's `closed`, and `e0`, its `shut`, until `a` reaches `linger`, and
  `L = c0 * s(e0 / arrive) * (1 - s(a / linger))`: the linger starts from the weight the closed picture had as the lids began to
  open. From the button, `eyesState` of `app.js` hands out `from` (`p` at the release) and `gone` (the seconds since it) once the
  button is let go, beside `since` as it is held, and `L = from * s(since / arrive) * (1 - s(gone / linger))`, the button's `w` at
  the release; `eyesNow` passes the button and `eyesLoop` keeps
  drawing a still or a paused video until the linger is over, and once more after. `L` is the larger of the two, and 0 with
  `open`, at the frame's `intensity` 0 (an option of `Session.frame` that every caller gives) and while the button is held.
  While the button's linger runs the closed picture keeps the button's clock. The guard's base pass sets `L` to 0, and the
  guard's blend softens the linger as it softens the rest. With `linger` 0 every pixel is as before.
- **Reduce flashing.** Where the guard's blend softens toward the input (`damp` below 1), its input is the input mixed toward
  the field by the larger of `p` and `w`, by the same pass, so that softening never brings the scene back through closed eyes.
- **The button**, "Close your eyes" (`#closed-eyes`, beside "Hold to compare"), or the `E` key: a toggle, `aria-pressed`, whose
  name becomes "Open your eyes". It is not kept in a link or in memory, and it stays as it is across a change of profile, a new
  picture and a jump. `p` climbs from where it is to 1 over 0.25 seconds of wall time after a press and falls to 0 as fast after
  a release (guessed). `e_p` is the wall seconds since `p` reached 1 in this hold: a press starts it again from 0, and it holds
  its value after a release, so the closed picture leaves with `p`. While `p` is above 0 the closed picture's clock is the wall
  seconds since the page loaded and its effects are told every frame is new, so that it moves over a paused video or a still,
  which the page then draws again every animation frame. A press during one of the
  profile's own spells carries on what that spell shows, its `spell`, its seconds and its clock (FX-91, `look` of `behindOf`), over
  a paused video by the wall clock; and letting go while a blink still holds the lids shut changes nothing, whether the press began in
  it or before it. What was on show is over once the lids are open. "Save picture" hands the
  session it draws with the same `look`, so that the file is the canvas. With every effect off, at intensity 0 or with no profile, the button still takes the picture to the field. A profile
  without `closed` shows the field at 0.03.
- **What the button does to the sound** (AU-28). For a profile with `closed.sound`, the track heard while the button is held is the
  closed sound from end to end, and a blink adds nothing to it. It comes in as any change of the sound does ([sound.md](sound.md), "When the
  settings change"), about 0.75 seconds after the press, with a crossfade of 0.6 seconds. Letting go brings the open track back over
  the profile's `closed.linger`, or 0.3 seconds where it has none (all guessed). Near the end of a round the
  crossfade is as long as what is left of it, and only with less than 0.3 seconds left does it wait for the next round, at most about 2 seconds. A round
  with no room for 0.3 seconds takes a shorter one, never under 0.05. The last press wins, and a change of the profile, the slider or the version while the
  button is held brings in the closed sound of that change. With "Change the sound" unticked, with "Hold to compare" held, or for a profile with no
  `closed.sound`, the button changes no sound. It never moves a saved video's sound.
  - The blinks go by the clock of the course, in the picture as in the sound. On a clip that loops under a course, such as the 10-second
    scenes, a spell runs on over the loop, and its closed sound is heard while the lids are shut (FX-100, `tests/loop-join.test.mjs`). After a press the
    course starts there, and both start with it (`tests/press-lids.test.mjs`).
  - The worker makes the closed sound ahead, once the open track has come in and nothing has been asked for in 2 seconds. A press before it is ready is heard when it is.
  - For a track of over 60 seconds (guessed) nothing is made ahead or kept. Each press runs the open list again and then the
    closed one, so it is heard later: by about the time a change of the slider takes, and the closed list's time more.
  - The camera's live sounds (`lib/sound/stream.js`) do not follow the eyes: not built yet.
- **Where it is drawn.** The live video (`renderClipFrame` of `app.js`), a still (`api.renderParsed`, with `eyes` while the button
  is down), `clip` of `lib/api.js` (and so the rating page) and Save video (`drawAll` of `lib/save-video.js`) all build their
  sessions with `closed`, so a profile's own spells are drawn alike. Only the live page passes the button.
- Held by `tests/closed-eyes.test.mjs`, and the sound by `tests/sound-closed.test.mjs`, `tests/sound-worker.test.mjs` and
  `tests/sound-closed-page.test.mjs`.
