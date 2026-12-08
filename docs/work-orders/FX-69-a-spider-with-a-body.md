# FX-69: a spider with a body

> **Status 2026-12-08:** written by the main session from FX-67's report; not read by a reader yet, not started.
> **2026-12-08:** for a builder on the page. Page tests. One round and a look. A small report file with its sheet:
> `docs/reports/FX-69.md`.

**Branch:** `fx-69`, from the commit this order is on.

## Why

The deliriant draft's misreading (`peripheral-information-misinterpretation`, FX-61, FX-65, FX-67) now and then takes
a dark thing at the edge of the view for a spider. FX-67 held the spider inside the frame and made it read as legs.
Its report (`docs/reports/FX-67.md`, the sheet's table and "Not done") says what is left: the legs meet at a point on
the wall and no dark body shows at their middle (`docs/reports/FX-67/spider.jpg`). The dark thing found is often a
corner or an edge, not a blob, so nothing in the scene stands in for a body. Four to eight bent legs round an empty
point read less as a spider than legs from a body would.

## What to build

1. **A body at the legs' middle.** A spider's shape gains a dark body where its legs meet: two rounded parts in a line,
   a smaller front and a larger back, turned with the spider's own small turn (`shapeOf`'s `turn`), drawn as the legs
   are drawn (the same darkening, soft edge and `ground` of FX-65). The legs start at the body's edge or under it, not
   from a point beside it. Sizes are yours to choose and guessed; as a start, a front of about 0.12 of the window's side
   across and a back of about 0.2, with the back on the side away from the legs' mean lift, or behind the front along
   the turn. Say what you chose and why.
2. **The body holds still while a leg twitches.** The one twitch of FX-65 stays a leg's.
3. **Nothing else moves.** A head and shoulders draws the same pixels as today. `amount` 0 draws the input. No
   placement changes: `reachOf`, `groundOf`, `capOf` and the windows found are the same, unless the body reaches past
   what they count (it should not: it lies well inside the legs' reach); if it does, say so and count it.
4. **The draft.** No figure of `web/profiles/deliriants-draft.json` changes, unless the body cannot be seen at the
   draft's `thick` 2.5 without one; then say which and why.

Every figure you choose is guessed; say so in the report.

## Checks

1. **Sheet** (the main check), `docs/reports/FX-69/spider.jpg`, under 400,000 bytes, made as FX-67's was (read its
   report for the clip, the version and the time): the same frame before and after, with a crop at about four times
   the size round the spider, and one more spider of another version (another count of legs and another turn), before
   and after. A line beside each tile says what it shows.
2. **The body is there:** in the made test scene (`web/tests/moved-and-misread.test.mjs`, `legs` 1), the pixels within
   0.08 of the window's side of the spider's middle are darker than the same frame drawn with the misreading's
   `amount` 0 by at least as much as the legs' pixels are. Fails today (the middle is the wall).
3. **The figure is unchanged:** with `legs` 0, the frame equals the frame of the module before your change, pixel for
   pixel, at three times of a hold (copy today's module into the tests as a "before", as earlier orders did, or hold the
   figure's frame in some other way that fails if it moves).
4. **Repeatable:** two runs of the same version and time give the same frame.
5. **Break check:** take the body out again (taken back after). Check 2 fails. Paste the failing line.
6. The existing tests of `web/tests/moved-and-misread.test.mjs` pass; a test that holds the spider's own pixels may
   change, and you say which and why.
7. The quick Python tests of CLAUDE.md, "Checks", pass. Read your own CI run on your pushed commit, its conclusion and
   its head SHA. Never run a failed job again.

## Bounds

`web/effects/peripheral-information-misinterpretation.js` (the spider's shape and its drawing), its tests, a look tool
under `tools/` if you need one, `web/README.md` (the effect's lines), `docs/TESTS.md` and the report. The deliriant
draft only if item 4 says so. No personal details, session identifiers or model names in any file. `docs/LOG.md`,
`docs/PROGRESS.json` and `CLAUDE.md` are left to the main session.
