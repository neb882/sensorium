# FX-50: a hall worth staying in, and closed eyes that see the same place

> **Status 2026-12-06:** written by the main session from its own look at FX-49's clips and a fact-finder's reading of
> `geometry` and the page's closed view, then read by a reader the same day: its findings are written in (the first
> draft's closed-eyes check used the visitor's button, which is told no hold, its checks of the four families could not
> set a family, and two of its checks could not fail). Not started.
> **2026-12-06:** for a builder. Page only (`geometry` is a prototype, HK-02). A small report: the pictures, and your
> last message is the record.

**Branch:** `fx-50`, from the commit this order is on.

**Why.** FX-49 lets the seed choose what each stay at the top of the DMT draft shows. The main session looked at its
clips and at the published page (`docs/LOG.md`, 2026-12-06, 05:41 and 06:01) and found two faults.

- **A hall stay is weak.** With the wheel taken away the hall is a web of thick, soft rainbow lines over a dim blur of
  the scene. It is plainly simpler than the wheel (crisp lines on black, pods that hold patterns) and the being. The
  cause is in the hall's own path of the shader (about lines 959 to 1056 of `web/effects/geometry.js`): a line's
  half-width and softness are fixed (`w`, about line 966, and the pattern functions), `bloom` mixes the lines toward a
  white field, and under `neon` the ground is 0.12 of the scene's coarse light, not black. None of the things that make
  the wheel rich reaches the hall: `nest`, `morph`, `restyle`'s looks (`looked`, `looksAt`) and `shine` touch only the
  wheel and the being.
- **Closed eyes do not see the place.** The draft closes its eyes for 3 to 6 seconds now and then. Behind the eyelids
  the `closed` list's own `geometry` runs the old turns (the wheel, then the being), whatever the open view is at, and
  its picture stays near black for about two seconds (`closed`'s `arrive` is 3). In one clip of a 10-second top the
  eyes were shut for 6 seconds, and the change of place happened unseen. A second model said the same of `arrive`
  (`docs/REFERENCES.md`, "The second model's look at each draft's picture, and its designs").

Do part B first: it is small. Commit each part by itself.

## Part A: a hall stay's own look

One new parameter of `geometry`, `hall`, from 0 to 1, default 0, steady as `places` is. At 0 every pixel is today's.
Above 0 it changes only a stay whose wheel is taken away: who "hall" and who "being over hall" (`wheelShare` 0, with
`places` above 0). Under a whole being the hall cannot be seen, and under a part of one (the slider from 0.84 to 0.92)
the new hall shows behind it. A stay with the wheel, the way in and the time before the hold are today's pixels at any
`hall`. Feed the shader `hall` times whether the stay is such a one, behind `if (uHall > 0.0)`, so that the cases
below can be exact. During the first half of a cover `placeAt` still gives the stay before's place, so the look
switches under the whole cover.

At `hall` 1 a hall stay shows this (every new figure is guessed and says so beside it):

1. **A black ground.** Between the lines the frame is black: no blur of the scene, no grey field.
2. **Crisp lines.** A line has a thin bright core and a narrow glow, as the wheel's lines have. It is not a wide soft
   band. `bloom` does not wash a hall stay toward white.
3. **Something inside the cells.** The wheel's pods hold patterns, and a cell of the hall is empty. Each cell of the
   hall holds a smaller figure of its own: a finer copy of the lattice, a small rosette, rows of beads along the lines,
   or what you find reads best. The frame then has detail at two sizes at least. One kind for each family is enough.
4. **Depth.** The lines thin and dim toward the far end at the centre, so that the hall reads as going in. The centre
   is dark or softly lit, not a bright blot.
5. **It changes whole, as the wheel does.** The hall's colours follow `restyle`'s schedule (`looksAt`), so that a
   hall stay's palette changes when the wheel's would. Take the wheel's three drawings (filled, lines on black, one
   colour) too if that is cheap. Say which you took.
6. **It still travels and turns** by the stay's own `inward` and `turn`, under `speeds()`, as today.

Between `hall` 0 and 1 the two looks are mixed. A change into and out of a hall stay is already under a cover (FX-49),
so nothing needs easing.

**What you may decide.** How each of the six is made, the figure inside a cell for each family, every new constant, and
the stream numbers of any new hash (not 4200 to 4206, 4300 or 4400 to 4408). Keep the cost down: say the time one
frame of the draft at 1 takes at 640 by 360 in a hall stay before and after, as the page's test browser draws it. If
the hall cannot be made to read as rich as the wheel in the shader as it stands, stop and say so with a picture. Do
not change `speeds()`. Say whether the new figures add swings that its table does not count, and correct the row on
flashing in `docs/EFFECTS.md` (about line 193) if what it says no longer holds: flashing is warned of, not capped.

**The draft.** `web/profiles/dmt-draft.json` gets `hall`: 1 over the whole slider (guessed), with its standing and
source in the entry's one `source` string. Its `about` already calls the place "a hall of glowing lines that draws inward": change that line only if it
is no longer true.

## Part B: closed eyes see the same place, sooner

1. **A seed for the places that both lists share.** Today the open list's `geometry` gets
   `versionSeed(version, i, 'geometry')` and the closed list's gets `versionSeed(version, i, 'closed geometry')`
   (`web/lib/render.js`, about lines 113 and 121), so the two would choose different places. For the closed list, give
   each effect's frame `info` a `placeSeed`: the seed of the first effect of the same name in the open list, where
   there is one. That seed is `seeds?.[i] ?? versionSeed(version, i, name)`, as line 114 has it, since `api.render`,
   `api.clip` and the rating page hand in `seeds`. `chain` gives one `info` to every effect (about line 190) and the
   closed list's `Session` is built with seeds only, so it needs a seed for each instance: a `placeSeeds` list on the
   inner `Session`, or what you find cleaner. Put the working-out of that list in a function that `render.js` exports,
   so that a test can call it. The visitor's button path gets the `placeSeed` too. `placeAt` draws its choices from
   `info.placeSeed ?? seed` (seed 0 is a seed). The open view's pixels do not change. The looks (colours, which cells come first) stay on each instance's own
   seed.
2. **The draft's closed `geometry`** gets `places` with the open list's curve and `visits` 14 (it has 20: the stays of
   the two lists must start together), and `hall` as the open list has it once part A is in. Leave its other values.
   Behind the eyelids the place is then the open view's place, in the closed list's own colours.
3. **`closed`'s `arrive`** goes from 3 to 1.2 (guessed; the main session saw two seconds of near black in two clips,
   and a second model proposed 1.1).

With the visitor's own button down the closed view is told no hold (`closedPicture`, about line 168): there the stays
run by the clock as today, and the closed place need not be the open one. A visitor who fixes `places` or `visits`
under Tune changes only the open list. Say both in `web/README.md`. `docs/PROFILES.md` (about lines 282 to 284) says
how the closed list is seeded: add the `placeSeed` there.

## Checks (page tests: new cases in `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs` and `web/tests/closed-eyes.test.mjs`)

Each new case fails on the code as it is today, or tests a thing that does not exist today. Luminance is 0.2126, 0.7152
and 0.0722 of the output's red, green and blue bytes.

1. **`hall` 0 is today.** Every test now in the three files, `web/tests/tunnel.test.mjs` and
   `web/tests/version.test.mjs` passes untouched, but for a case that pins the draft's `arrive` or the closed list's
   `visits`: change only that figure in it and say which. A new case: the same values with `hall` 0 and with `hall`
   left out give the same pixels at the middle of a hall stay.
2. **Only a stay without the wheel changes.** With `places` 1 and a seed whose stays include the wheel alone, the being
   over the wheel and the hall alone (search seeds, as `draft-dmt.test.mjs` does at about line 662): at the middle of
   the first two, `hall` 1 and `hall` 0 give the same pixels. At the middle of the hall's they differ by more than 12
   levels on average.
3. **A black ground.** At the middle of a hall stay with `hall` 1, `takeover` 1 and `neon` 1 over the page's test
   scene, for each of the four families: the 20th percentile of luminance is under 8 of 255 levels. A stay's family is
   the seed's choice and `form` cannot set it, so search seeds for a hall stay of each family. Today the reader
   measured 57.8 for a spiral stay (seed 1, its stay 2, at 256 by 192), with a median of 82.5.
4. **Crisp, and more to see.** In the same four frames the mean difference of luminance between a pixel and its right
   neighbour is at least twice what `hall` 0 gives (the reader measured 4.21 for that spiral stay). (Guessed. Measure first: if a frame that reads well does not meet
   it, say what you measured and stop for the main session.)
5. **Repeatable, and nothing drawn.** The same seed, values and `info` give the same pixels twice in a hall stay. If
   part A adds a hash, check that case by a break for one run (the hash is in the shader, so break what feeds it its
   seed), and say what it printed. `geometry` alone with `amount`, `wheel` and `face` 0, `places` 1 and `hall` 1 gives
   the input at the middle of a hall stay: check this case by a break too (the black ground left unscaled by what is
   drawn), and say what it printed. The draft at intensity 0 gives the input there, as it does today.
6. **The same place behind the eyelids** (no browser). For versions 0 to 5 of the draft and a hold of 56 seconds, at
   the middle of each stay: `placeAt` with the closed list's values and an `info` that carries the `placeSeed` that
   `render.js`'s exported function gives the closed `geometry` returns the open list's place (who, family, signs,
   factor) and the same stay number. Without the `placeSeed` the whos differ (the reader found they differ in every
   one of the six versions).
7. **The closed picture follows** (in the page, by the draft's own blinks: the visitor's button is told no hold and
   cannot show it). The draft at 1 and a hold of 56 seconds. Take `seconds` inside a spell of the draft's `blinks`, at
   least `arrive` after the lids are shut, from the schedule as `closed-eyes.test.mjs` finds one (about lines 47 to
   49), and give `sinceTop` and `topLasts` beside it (`render` takes them apart from `seconds`). For a version and an
   even stay where the open place is the hall alone, the frame differs by more than 40 levels on average from the
   frame of the same draft with the closed `geometry`'s `places` set to 0, which shows the old turn's wheel there.
   (Guessed: measure first and say the figure.)
8. The quick tests of `CLAUDE.md`. CI on your head, the whole run, read by you. A failed job is not run again.
9. **Pictures for the main session**, in `docs/reports/FX-50/` (JPEG, each under 400,000 bytes, looked at by you
   first), drawn through `tools/fx48_look.mjs` (a cell takes `version`, `sinceTop`, `topLasts`, `eyes`):
   - one sheet of the four families at the middle of a hall stay over frame 96 of the page's test video, `hall` 0 above
     `hall` 1, with a wheel stay and a being stay of the draft beside them for comparison;
   - one strip of a single hall stay at `hall` 1, six moments half a second apart;
   - the sheet of versions 0 to 5 by four stays of a 56-second hold, as `docs/reports/FX-49/` has it;
   - one row of the closed view at the middle of each of four stays, for one version, under the open view's row. The
     closed row is drawn inside a spell of the draft's blinks (`seconds` in a spell, `sinceTop` at the stay's middle),
     and the open row with `seconds` outside one.
   Then one clip of version 4 through `tools/page_clip.mjs` over a 50-second file made from a picture in the
   repository, at a height of 180 with `--intensity 1 --rise 4 --fall 4`. Count it with `uv run sensorium flash` and
   say the count. Flashing is warned of, not capped (`CLAUDE.md`). The clip is not committed.

Say in your last message, in plain words, how a hall stay now compares with the wheel to your eye, and what is still
weaker.

## Files

`web/effects/geometry.js`, `web/lib/render.js` (the `placeSeed` only), `web/profiles/dmt-draft.json` (`hall`, the
closed `geometry`'s `places`, `visits` and `hall`, and `arrive`), `web/tests/geometry.test.mjs`,
`web/tests/draft-dmt.test.mjs`, `web/tests/closed-eyes.test.mjs`, `web/README.md` and `docs/EFFECTS.md` (the effect's
lines, and where they say what the closed view draws), `docs/PROFILES.md` (the seeds of the closed list), `docs/TESTS.md` (the rows of the test files you touch), `docs/reports/FX-50/` (the pictures only). Do
not edit another effect, another profile, anything under `sensorium/`, `web/effects.json`, `CLAUDE.md`,
`docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
