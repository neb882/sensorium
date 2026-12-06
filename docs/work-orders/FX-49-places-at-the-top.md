# FX-49: places at the top of the DMT draft, picked by the seed

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of `geometry` and the draft, then read
> by a reader the same day: its findings are written in (the first draft's hall could not be seen behind the wheel, two
> of its checks could not pass and its pictures could not be drawn as written). Not started.
> **2026-12-06:** for a builder. Page only (`geometry` is a prototype, HK-02). A small report: the pictures, and your
> last message is the record.

**Branch:** `fx-49`, from the commit this order is on.

**Why.** The owner's word of 2026-12-06: "should we have more variation with the DMT breakthrough-dose visuals?" Today
the top of the DMT draft is one place. The hold at the top is cut into equal stays (`turnOf`, `web/effects/geometry.js`,
about lines 131 to 160): the wheel alone in the even stays, the being over it in the odd ones. The hall behind them is
set by the profile's `form` curve and never changes during the hold. The seed changes only each look's colours and
which cells appear first. Two versions of the page ("Another version", WB-48) therefore show the same places in the
same order at the same times. Written reports name many places (rooms, halls, other dimensions, voids:
`docs/REFERENCES.md`, "What written sources say of the way into the top of DMT", described), and the second
replication's top goes through a wheel, a hall of striped columns, two beings and coiled serpents, with a white
blow-out or a cut to dark between them (`docs/REFERENCES.md`, "The sound at the top of DMT in three references",
described by a second model).

This order makes the seed choose what each stay shows, from what `geometry` can already draw. New scenes (a hall of
columns, a dome), ways in other than the tunnel, and the sound of each place are later orders.

## What to build

One new parameter of `geometry`, `places`, from 0 to 1, default 0, steady as `visits` and `folds` are. At 0 every pixel
is today's. Above 0 the seed chooses a place for each stay of the hold at the top. Every new figure is guessed and says
so beside it. Nothing is kept from frame to frame: a place is worked out from the seed, the stay's number and the
frame's `info`, as `turnOf` works today.

What can be seen today, so that the choice is of things that show: with `wheel` at 1 the wheel's paint fills the whole
frame (`mix(linear, looked(wheelPaint), uWheel)`, about line 902), so the hall behind (`form`, `inward`, `turn`) is
hidden, and `uWheel` is not scaled by anything a stay sets (about line 1030). The wheel reads `folds` (its pods) and
turns at its own fixed rates (`WHEEL_RATES`). The being reads neither.

For each stay after the first the seed chooses:

1. **Who is there.** One of four: the wheel alone; the being over the wheel; the hall alone (the wheel taken away, so
   that the geometry going in fills the frame, with its soft lit centre); the being over the hall. This needs a factor
   on the wheel for the stay. No two stays that follow one another have the same choice (at `places` 1). With `places`
   under 1 a stay keeps today's turn (wheel, being, wheel) with a chance of one less `places`.
2. **The hall, in a hall stay.** One of the four families, as a whole `form` (0 honeycomb, 1 rings and ribs, 2 spiral,
   3 cobweb), and the signs of `inward` and of `turn`, each flipped with a chance of a half. `speeds()` is applied to
   the stay's own values.
3. **How many cells round the centre.** The profile's `folds` times one of 0.75, 1, 1.25 and 1.5, to the nearest even
   whole number from 4 to 16, a tie going down. It shows in the wheel's pods and in the hall. With `places` under 1
   the factor is 1 with a chance of one less `places`.
4. **How long the stay is.** With a hold of known length (`topLasts`), each stay's share is drawn from 0.7 to 1.4 and
   the shares are made to add up to the hold, so the number of stays and the hold's length are today's. With `places`
   under 1 a share is mixed toward 1 by one less `places`. With no `topLasts` (a still, a loop, the camera) every stay
   is `visits` seconds, as today, and the places are chosen by the stay's number in the same way.

**The first stay, before it and after the last.** The first stay is the wheel alone with the profile's own values,
because the way in opens on the wheel and nothing may jump as the top arrives. Before the hold (`sinceTop` under 0) the
picture is today's. From the end of the hold on, the last stay's place holds through the come-down.

**The change between two places is covered.** A change of who, of hall or of cells re-lays the pattern, so it happens
where the pattern cannot be seen. Each change gets one of two covers, chosen by the seed: a yellow-white flare or a
fall to black. A cover is a mix of the whole frame toward one flat colour that reaches the flat colour itself at its
middle (today's flare, about lines 910 to 912, does not reach a flat field: do not reuse its arithmetic). It lasts
today's ease (min(1.2, a third of the stay) seconds) from the start of the new stay, and the place's values switch at
its middle: before the middle the frame is the old place under the cover. A cover is not scaled by `face` or by
`burst`. It is scaled by what `geometry` draws, so that where `amount`, `wheel` and `face` are all 0 the frame is the
input (the shader's early return, about line 793, must know of the cover). With `places` 0 today's flare is unchanged.
Flashing is warned of, not capped (`CLAUDE.md`): count the clips you draw and say the counts.

**The draft.** `web/profiles/dmt-draft.json` gets `places`: 0 up to 0.8 and 1 from 0.84 up (guessed), with its
standing and source. Change nothing else in it.

**What you may decide.** The chances not given above, the stream numbers (new ones: do not reuse 4200 to 4206 or 4300),
the covers' two colours, whether the wheel's own turning may change its direction with a place, and the names of the
functions. Say what you chose. If a choice above cannot be built as written, or the top reads worse with it than
without, stop and say so with a picture.

## Checks (page tests: new cases in `web/tests/geometry.test.mjs` and `web/tests/draft-dmt.test.mjs`)

Each new case fails on the code as it is today, or tests a function that does not exist today. Luminance in these
checks is 0.2126, 0.7152 and 0.0722 of the output's red, green and blue bytes.

1. **`places` 0 is today.** Every test now in `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`,
   `web/tests/tunnel.test.mjs` and `web/tests/version.test.mjs` passes untouched (the reader found none that the
   draft's new parameter moves). A new case: the same values with `places` 0 and with `places` left out give the same
   pixels, at three moments of a hold.
2. **The choice, as a pure function** (no browser). Over seeds 1 to 200, a hold of 56 seconds and `visits` 14 (four
   stays), `places` 1: the first stay is the wheel alone with a factor of 1 on `folds`; no two neighbours have the same
   who; each of the four whos is in at least a tenth of all the stays after the first; each of the four families is in
   at least a tenth of the hall stays; the shares add up to the hold within a thousandth of a second, and every stay
   lasts from 0.5 to 1.7 times 14 seconds. Among seeds 1 to 20 there are at least 10 different orders of who.
3. **Repeatable.** The same seed, values and `info` give the same choice and the same pixels, twice. Check this test by
   breaking the code it covers: put `Math.random()` into the choice so that every call differs, for one run. The break
   must fail the test. Say what you ran and what it printed.
4. **A change is covered.** With `places` 1, at the middle of each change of place for three seeds: the frame is one
   flat field, with a spread of luminance (the 90th less the 10th percentile) under 6 of 255 levels. Half a stay later,
   in a stay with the wheel or the being, the spread is over 40 (measure it first: if a frame that reads well does not
   meet 40, say what you measured and stop for the main session).
5. **Intensity 0 and nothing drawn.** The draft at intensity 0 gives the input, at a moment that is the middle of a
   change at intensity 1. `geometry` alone with `amount`, `wheel` and `face` 0 and `places` 1 gives the input at the
   middle of a change.
6. **Two versions differ at the top.** The draft at intensity 1 with a hold of 56 seconds, at the middle of the third
   stay, for two versions (the seeds `versionSeed` gives `geometry` at its place in the draft) that the pure function
   gives different whos: the frames differ by more than 12 levels on average over the middle third of the frame.
7. The quick tests of `CLAUDE.md`. CI on your head, the whole run, read by you. A failed job is not run again.
8. **Pictures for the main session**, in `docs/reports/FX-49/` (JPEG, each under 400,000 bytes, looked at by you
   first). `clip.frame` cannot be told of a hold; `window.sensorium.render` can (`sinceTop`, `topLasts`, `seconds`,
   `version`: `web/lib/api.js`, about line 62). Give a cell of `tools/fx48_look.mjs` those four and draw through
   `render`. One sheet: a row for each of versions 0 to 5 of the draft at intensity 1, a column for the middle of each
   of four stays of a 56-second hold, over frame 96 of the page's test video. One strip of a single change with a
   flare, and one of a change through black, at five moments each. Then one whole clip of version 0 through
   `tools/page_clip.mjs`: it needs a video file and runs the course over the file's own length, so first make a file
   of 50 seconds from a picture in the repository (`tools/make_test_clip.py` and ffmpeg, under `out/`), and draw it at
   a height of 180 with `--intensity 1 --rise 4 --fall 4` (a hold of 42 seconds, three stays). Count it with
   `uv run sensorium flash`. The clip is not committed: say its count.

## Files

`web/effects/geometry.js`, `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`,
`web/profiles/dmt-draft.json` (the one parameter), `web/README.md` (the effect's lines), `docs/EFFECTS.md` (the same,
where it lists `geometry`'s parameters, and its row on flashing, about line 193, which says the whole frame changes
once a stay with one flare), `docs/TESTS.md` (the two rows), `tools/fx48_look.mjs` (a cell's `version`, `sinceTop` and
`topLasts` only), `docs/reports/FX-49/` (the pictures only). Do not edit another effect, another profile, anything
under `sensorium/`, `web/effects.json`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
