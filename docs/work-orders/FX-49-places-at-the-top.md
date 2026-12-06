# FX-49: places at the top of the DMT draft, picked by the seed

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of `geometry` and the draft. Not read
> by a reader yet. Not started.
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

One new parameter of `geometry`, `places`, from 0 to 1, default 0. At 0 every pixel is today's. Above 0 the seed
chooses a place for each stay of the hold at the top, and `places` says how far a place may differ from the profile's
own values. Every new figure is guessed and says so beside it. Nothing is kept from frame to frame: a place is worked
out from the seed, the stay's number and the frame's `info`, as `turnOf` works today.

For each stay the seed chooses:

1. **Who is there.** One of three: the wheel alone, the being over the wheel, or neither (the hall alone, with nothing
   in its middle). The first stay is the wheel alone, because the way in opens on the wheel. No two stays that follow
   one another have the same choice. With `places` under 1 the choice falls back to today's turn (wheel, being, wheel)
   with a chance of one less `places`.
2. **The hall.** The family of the geometry behind (`form`: 0 honeycomb, 1 rings and ribs, 2 spiral, 3 cobweb). The
   stay's `form` is the profile's value moved by up to `places` times 1.5 either way, held to 0 to 3.
3. **How many cells round the centre.** The profile's `folds` times one of 0.75, 1, 1.25 and 1.5, to the nearest even
   whole number from 4 to 16. With `places` under 1 the factor is 1 with a chance of one less `places`.
4. **Which way it travels.** The signs of `inward` and of `turn` may each flip, with a chance of half of `places`.
5. **How long the stay is.** Each stay's share of the hold is drawn from 0.6 to 1.6 and the shares are made to add up
   to the hold, so the number of stays and the hold's length are today's. With `places` under 1 a share is mixed toward
   1 by one less `places`.

**The change between two places is covered.** A change of hall, of cells or of travel re-lays the whole pattern, so it
must happen where the pattern cannot be seen. Each change gets one of two covers, chosen by the seed: the yellow-white
flare that `burst` draws today, taken to the whole frame, or a fall to black and back. A cover lasts about as long as
today's ease (min(1.2, a third of the stay) seconds), and the place's values switch at its middle. Today's flare comes
only as the being arrives and is scaled by `burst` and `face`. With `places` above 0 every change of place has a
cover whatever `burst` is, and a change to the being that the seed gives a flare keeps today's `burst` as its least.
Flashing is warned of, not capped (`CLAUDE.md`): count the clips you draw and say the counts.

**The draft.** `web/profiles/dmt-draft.json` gets `places`: 0 up to 0.8 and 1 from 0.84 up (guessed), with its
standing and source. Change nothing else in it.

**What you may decide.** The chances, the stream numbers (new ones: do not reuse 4200 to 4206 or 4300), the shape of the
covers, and the names of the functions. Say what you chose. If a choice above cannot be built as written, or the top
reads worse with it than without, stop and say so with a picture.

## Checks (page tests: new cases in `web/tests/geometry.test.mjs` and `web/tests/draft-dmt.test.mjs`)

Each new case fails on the code as it is today, or tests a function that does not exist today. Say what each printed
before your change where it could run.

1. **`places` 0 is today.** Every test now in `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`,
   `web/tests/tunnel.test.mjs` and `web/tests/version.test.mjs` passes. You may change a case of `draft-dmt.test.mjs`
   only where it reads the draft's top with the draft's own values and the draft's new `places` moves it: say which
   and why. A new case: the same values with `places` 0 and with `places` left out give the same pixels.
2. **The choice, as a pure function** (no browser). Over seeds 1 to 200, a hold of 56 seconds and `visits` 14 (four
   stays), `places` 1: the first stay is the wheel alone; no two neighbours have the same who; each of the three whos
   is in at least a tenth of all the stays after the first; each of the four families is the nearest to some stay's
   `form`, given a profile `form` of 1; the shares add up to the hold within a thousandth of a second, and every stay
   lasts from 0.5 to 1.7 times 14 seconds. Among seeds 1 to 20 there are at least 10 different orders of who and
   nearest family.
3. **Repeatable.** The same seed, values and `info` give the same choice and the same pixels, twice. Check this test by
   breaking the code it covers (`PYTHONDONTWRITEBYTECODE` is for Python: here, change the hash's stream by the time of
   day for one run): the break must fail it. Say what you ran.
4. **A change is covered.** With `places` 1, at the middle of each change of place for three seeds: the frame is one
   flat field, with a spread of light (the 90th less the 10th percentile of luminance) under 16 of 255 levels. Half a
   stay later the spread is over 40.
5. **Two versions differ at the top.** The draft at intensity 1 through a clip with a hold of 56 seconds, at the middle
   of the third stay, for two seeds that the pure function gives different whos: the frames differ by more than 12
   levels on average over the middle third of the frame.
6. The quick tests of `CLAUDE.md`. CI on your head, the whole run, read by you. A failed job is not run again.
7. **Pictures for the main session**, in `docs/reports/FX-49/` (JPEG, each under 400,000 bytes, looked at by you
   first). One sheet: a row for each of versions 0 to 5 of the draft at intensity 1 (`versionSeed`, WB-48), a column
   for the middle of each of four stays of a 56-second hold, over frame 96 of the page's test video. One strip of a
   single change with a flare, and one of a change through black, at five moments each. Draw only the moments you
   need, through `api.clip` (see how `tools/fx48_look.mjs` draws a cell): do not draw whole clips for the sheet. Then
   one whole clip of version 0 through `tools/page_clip.mjs` at a height of 180 (the forest clip is not in the
   repository: use the page's test video, `--intensity 1 --rise 6 --fall 6`), counted with `uv run sensorium flash`,
   not committed: say its count.

## Files

`web/effects/geometry.js`, `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`,
`web/profiles/dmt-draft.json` (the one parameter), `web/README.md` (the effect's lines), `docs/EFFECTS.md` (the same,
where it lists `geometry`'s parameters), `docs/TESTS.md` (the two rows), `tools/fx48_look.mjs` (only what a cell lacks
for the sheet), `docs/reports/FX-49/` (the pictures only). Do not edit another effect, another profile, anything under
`sensorium/`, `web/effects.json`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
