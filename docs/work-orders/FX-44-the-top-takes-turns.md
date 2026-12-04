# FX-44: at the top of DMT the wheel and the being take turns

> **Status 2026-12-04:** written and read by a reader, not started.
> **2026-12-04:** designed and written by the main session. For a builder: it changes how a picture is computed.

**Branch:** `fx-44`, from the commit this order is on.

**Why.** The owner's second Symmetric Vision reference holds its wheel for about 36 seconds and then its being for
about 32 (`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication"; described). In the DMT draft the
slider is the arc. So a hold at intensity 1 shows the being alone for its whole length, and a 10-second come-up passes
the wheel in under two seconds (DR-10 gave the wheel 0.18 of the slider, `docs/reports/DR-10.md`). A hold of any length
should show both, the wheel first.

The taking of turns is not in the reference, which goes from the wheel to the being once. It is how a hold longer
than the reference's shows both. Every figure here is a guess.

## Do

It is in `web/effects/geometry.js`, a page prototype with no Python version, in `web/lib/api.js` and in their tests.

1. **`visits`**, a new parameter of `geometry` (0 to 120, default 0, `steady: true`): the seconds one stay lasts at the
   top. At 0 nothing changes: the being is there whenever `face` is up, whatever the frame's `info` holds.
2. **`burst`**, a new parameter (0 to 1, default 0; not steady, and not a strength): how far the frame flares yellow
   and white as the being arrives. At 0 nothing changes.
3. **`turnOf(values, info)`**, a pure function exported beside `looksAt`, returns `{ presence, burst }`, both from 0 to
   1. `apply` hands the shader `uFace = values.face * presence` and a new uniform `uBurst = values.face * burst`.
   `uWheel` is not touched: the being is mixed over the wheel, so at presence 0 the wheel shows alone. It is worked out
   in the page's 64-bit numbers from the frame's own `info`. Nothing is kept from frame to frame.
   - With `visits` 0: `{ presence: 1, burst: 0 }`.
   - `info.sinceTop` is the seconds since a course reached its top, under 0 during the come-up. `info.topLasts` is the
     length of the hold at the top, in seconds. Each counts as given only if it is a finite number, and `topLasts`
     only if it is 0.1 or more.
   - **The stay.** With `topLasts` given the hold is cut into a whole number of stays, two or more:
     `count = max(2, round(topLasts / visits))` and `stay = topLasts / count`. Otherwise `stay = visits`.
   - **The clock.** `sinceTop` where it is given. Otherwise `info.seconds + 1.5 * stay`, so that with no course the
     first frame is in the middle of a stay of the being, and a still is drawn as it is today.
   - **The turn.** With the clock under 0 the presence is 0. Otherwise the stay's number is `floor(clock / stay)`: an
     even stay is the wheel's (0) and an odd stay the being's (1).
   - **The edges.** The presence moves to a stay's value from the value of the stay before over the first seconds of
     the stay: `ease = min(1.2, stay / 3)`, `x = (clock - number * stay) / ease` held to 0 and 1, and the share moved
     is `x * x * (3 - 2 * x)`. Stay 0 has nothing before it: the presence is 0 from its start.
   - **The end of the hold.** With `topLasts` given and the clock at `topLasts` or past it, the presence is the whole
     value of stay `count - 1`, and the burst is 0. A come-down then begins from a whole wheel or a whole being.
   - **The burst** is `values.burst * 4 * p * (1 - p)` while the presence `p` is rising into a stay of the being, and 0
     at every other time: while the being leaves, in a still, and with no stay before.
4. **The shader.** After the being's mix at the end of `main()`:
   `if (uBurst > 0.0) linear = intoGamut(vec3(1.0) - (vec3(1.0) - linear) * (vec3(1.0) - uBurst * FLARE));` with
   `FLARE = vec3(1.0, 0.82, 0.18)`, the yellow the bloom already uses. Dark ground lifts to yellow, and the wheel's
   and the being's bright dots and lines stay bright over it. It is built to the reference's second at about 94
   seconds: "the whole frame goes yellow and white for about a second, with the pods' dots still showing". Because
   `uBurst` carries `face`, nothing flares where there is no being to arrive, and intensity 0 is the input.
5. **The page's API** (`web/lib/api.js`, `renderParsed`): two options beside `hold`, `sinceTop` and `topLasts`. Each
   is left out, null or a finite number, and `topLasts` is 0 or more; anything else is refused as a bad `hold` is,
   with a `ProfileError` that names the option. Each that is given goes into the frame's `info` under its own name,
   and one that is not given is left out of `info`. WB-40 hands the two from the page's own course in `web/app.js`
   and `web/lib/save-video.js`: do not touch those two files. Until WB-40 is merged the page hands neither, so a
   video at intensity 1 shows the being for its first 7 seconds and then the turns.
6. **The draft** (`web/profiles/dmt-draft.json`, `geometry`): `"visits": [[0, 14]]` and `"burst": [[0, 0.6]]`, and one
   sentence in `geometry`'s `source`. Touch nothing else in the file: WB-40 adds a key at its top, and the main session
   writes the draft's `about` when both are merged.
7. **Tests.**
   - `web/tests/geometry.test.mjs`, with no browser, on `turnOf`:
     - `visits` 0 gives `{ presence: 1, burst: 0 }` whatever `info` holds;
     - `visits` 10, no `sinceTop`: presence 1 at 0, 2 and 4.9 seconds; 0 at 7 and 13; 1 again at 17;
     - `visits` 10 with `sinceTop`: 0 at -3, 0 and 3; 0.5 at 10.6, within 1e-9; 1 at 11.5 and 13; 0 at 23;
     - `visits` 14 with `topLasts` 10: the stay is 5; 0 at 2; 1 at 8, 10, 12 and 14;
     - `visits` 14 with `topLasts` 42.5: three stays; the presence at 42.5 and after is 0, and the burst is 0;
     - the burst with `visits` 10 and `burst` 1: 1 at `sinceTop` 10.6 within 1e-9, 0 at 11.5, 0 at 20.6 (the being
       leaving), 0 at every time with no `sinceTop` under 15 seconds;
     - a `topLasts` of 0, a NaN and an infinite `sinceTop` are taken as not given.
   - `web/tests/draft-dmt.test.mjs`, frames through the API (`drawGeometry` hands on the two new options):
     - with `visits` 10 and no `sinceTop`, the frame at 2 seconds equals the frame `visits` 0 draws at 2 seconds, and
       the frame at 13 seconds equals the frame `face` 0 draws at 13 seconds, each to the last level;
     - with `visits` 10 and `sinceTop` 3 the frame equals `face` 0's, and with `sinceTop` 13 it equals `visits` 0's;
     - at `sinceTop` 10.6, `burst` 1 gives more mean light than `burst` 0, and at 11.5 the two frames are equal;
     - at intensity 0 with `visits` 10, `burst` 1 and `sinceTop` 10.6 the frame is the input;
     - the API refuses a `sinceTop` that is a string and a `topLasts` under 0.
   - The existing tests of both files pass unchanged: they are the proof that a draw with `visits` 0 is as before.
   - The intensity 0 test guards a hard rule: break the code it covers, with `PYTHONDONTWRITEBYTECODE=1` set where
     Python runs, and see it fail (`CLAUDE.md`, "Checks").
8. **Words:** the two parameters' `does` lines, the effect's header, `web/README.md`'s row for `geometry`,
   `docs/EFFECTS.md`'s row for the prototype and its row in the table of what flashes, and `docs/TESTS.md`'s rows for
   the two test files. Do not edit `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

Three other orders run beside this one. WB-40 changes `web/app.js`, `web/lib/save-video.js`, `web/lib/profile.js`,
`web/lib/render.js`, `web/lib/sound/` and the Python. FX-45 changes `web/effects/apparitions.js` and
`web/effects/projections.js`. FX-46 changes `web/effects/visual-disconnection.js`. Touch none of those files.

## Checks

All strips are drawn through the page's API on `docs/images/forest.png` (CC0, committed) with the DMT draft at
intensity 1 and `seconds` set to `sinceTop + 10`. There is no come-up in them: a frame under 0 is the top with the
wheel alone.

- Strip 1, no `topLasts`: `sinceTop` from -2 to 30 in steps of 2. The wheel alone from -2 to 14, the being from 16 to
  28, the wheel again at 30. No flare is in it: the flare lasts from 14 to 15.2.
- Strip 2, the arrival: `sinceTop` 14 to 15.2 in steps of 0.2. The presence is 0, 0.07, 0.26, 0.5, 0.74, 0.93 and 1,
  and the flare's share at `burst` 0.6 is 0, 0.16, 0.46, 0.6, 0.46, 0.16 and 0.
- Strip 3, `topLasts` 10: `sinceTop` 0 to 14 in steps of 1. The wheel alone to 5, the being whole from 7, and still the
  being from 10 to 14.
- The three are committed in `docs/reports/FX-44/` as JPEGs under 400,000 bytes each.
- One clip with no course: the forest clip (CC0, <https://archive.org/details/postfire15years>; `curl -sSL -o
  out/clips/forest.webm https://archive.org/download/postfire15years/postfire2.webm`, 96,350,004 bytes, 30 seconds, no
  part of it committed) through `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video
  out/clips/forest.webm --intensity 1 --seconds 24 --height 360 --out out/fx-44/dmt.mp4`. About 12 minutes in software.
  It shows the being to 7 seconds, the wheel from about 8 to 21, the flare from 21 to 22.2 and the being after.
- Its flash count and loudness figures, as `page_clip.mjs` prints them, in the report, beside the count of the same
  command with `burst` 0 in a copy of the draft kept in `out/`. Flashing is measured and reported, never capped. The
  report says in words what the turns add: the whole frame changes from the wheel to the being or back once a stay,
  and the flare is one rise and fall of the whole frame's light once in two stays.
- Look at every picture you make. The report says what each shows, in plain words, and not whether it is plausible.
- The page tests you touched, the quick tests of `CLAUDE.md`, and CI on your head.
- `docs/reports/FX-44.md`.
