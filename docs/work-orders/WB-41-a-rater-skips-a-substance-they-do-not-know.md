# WB-41: a rater skips a substance they do not know, and a sitting can hold more than one substance

> **Status 2026-12-05:** written by the main session. Not read by a reader yet. Not started.
> **2026-12-05:** the owner's ask: "some people might have lots of experience with one profile but not another. can you
> make an option that is something like 'skip, I have no exposure to this substance'". For a builder.

**Branch:** `wb-41`, from the commit this order is on.

**Why.** The rating page (`web/rate.html`, `web/rate.js`, `web/lib/sitting.js`; `docs/RATING.md` has the design, and
`web/README.md`, "The rating page", how it is built) runs one sitting on one set, `rate/sets/ketamine-1.json`, named in
`rate.js` line 10. It asks one question about the rater, `basis`, for the whole sitting. A rater who knows one
substance and not another has no way to say so, and when sets for the other profiles exist a sitting would ask them
about all of it. Read `docs/RATING.md` whole before anything else.

## What to build

1. **A list of sets.** `web/rate/sets/index.json` lists the sets the page offers, in order, by name
   (`["ketamine-1"]` today). The page reads the list and each set it names, and checks each as it checks the one set
   today (the copies' sha256, the photograph). A set that fails its check is left out with one plain line that says
   which, and the others are still offered. `rate.js` no longer names a set.
2. **A choice for each substance, before the first trial.** After what the rater is told today (`docs/RATING.md`, "What
   a sitting is": the approximations, the flash warning with its opt-in, that nothing leaves the device), the page
   shows one row for each set: the substance's name, about how long it takes, and four choices, one of them chosen:
   - "My own memory"
   - "What I have read or watched"
   - "Rather not say" (chosen at first, as `basis` is today)
   - "Skip: I do not know this one"
   This replaces today's one `basis` question: the question is now asked for each substance. The sentence the page
   shows today before `basis` is answered (that "my own memory" in a saved file is a statement about the rater, and
   that the file is theirs) stays, above the rows. The start button is off, with a line that says why, while every
   substance is skipped.
3. **The sitting** runs the substances that were not skipped, in the list's order, each as a sitting runs today (its
   own count of every clip before one is shown, its own parity frame, its own seeded shuffle). Between two
   substances the page says which comes next and offers three buttons: start it, skip it, or stop here and save. At
   every trial the page says which substance is asked about, as it does today.
4. **The saved file** holds every substance of the list: for one that was rated, what a file holds today for a
   sitting (`set`, `set_sha256`, `basis`, `parity`, the trials); for one that was skipped, its `set`, `set_sha256` and
   `"basis": "skipped"`, with no trials. A skip made between two substances is saved the same way. A skip records
   nothing of why: the file says only that the part was skipped. A substance not reached because the rater stopped is
   saved as `"basis": "not reached"`. Raise the file's `format`. Whatever reads a saved file today (the counting of
   files, `docs/RATING.md`, "Putting files together", and any tool or test that parses one) takes the new format, and
   says what it does with a file of the old one.
5. **One set behaves as today, with the new choices.** With only `ketamine-1` in the list the page shows one row. Its
   skip leaves nothing to rate, so the start button is off.

## Words

- The page's words give no amount of anything and say nothing of how often or how lately (`CLAUDE.md`, "No dosing or
  usage content"). "I do not know this one" and not a question about use.
- No profile's name, draft number, effect name or intensity is shown, as today. A substance's name is the set's
  `substance`.
- Plain words, short lines. The rows work with the keyboard and a screen reader (a group with a name for each
  substance), and at 390 by 844.

## Not in this order

- New sets. Only `ketamine-1` is real today; sets for the other profiles, a `make_set.py` that takes a profile with
  an effect only the page draws, and what the rating page does with a clip over the flash limit now that flashing is
  warned of and not capped (`CLAUDE.md`), are the next order. Build and test the list with a second set made for the
  tests (as `web/tests/rate-set-24.json` is a short set for the tests), of another substance's name, kept under
  `web/tests/`.
- A link to the rating page from the main page.
- Any change to what a trial shows or asks.

## Files

`web/rate.html`, `web/rate.js`, `web/rate.css`, `web/lib/sitting.js`, `web/rate/sets/index.json` (new); the tests
`web/tests/rate-page.test.mjs`, `rate-refuse.test.mjs`, `rate-frames.test.mjs`, `ratetools.mjs`, `make_set.py` only if
the list needs it, and a second test set under `web/tests/`; `docs/RATING.md` (the sitting, the saved file, "What
waits"), `web/README.md` ("The rating page"), `docs/TESTS.md`'s rows; `docs/reports/WB-41.md`. Do not edit a file of
`web/rate/sets/ketamine-1.json` or its folder, a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or
`docs/LOG.md`.

HK-07 is on branch `hk-07` and changes `web/tests/rate-page.test.mjs` at line 26 (it reads a set's own copy of a
profile) and `web/tests/make_set.py` (a helper that finds a profile's file). If it is on this order's commit when you
start, build on it; if not, keep clear of those lines.

## Checks

- Page tests, each failing without what it tests:
  - two sets in the list, one skipped: only the other's trials are shown, and the saved file holds both, the skipped
    one with `"basis": "skipped"` and no trials;
  - every substance skipped: the start button is off and says why;
  - a skip and a stop between two substances: the file says `skipped` and `not reached`;
  - each substance's `basis` is saved as chosen, and "Rather not say" is chosen at first;
  - a set that fails its check is left out with its line and the other is offered;
  - one set in the list: the sitting and its file's trials are as before this order (the file's new shape aside).
- The existing rating tests pass, changed only where the file's shape or the page's first screen changed, each change
  with a sentence in the report.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-41/`, JPEG under 400,000 bytes each: the first screen
  with two substances at 1280 by 800 and at 390 by 844, the screen between two substances, and the first screen with
  every substance skipped.
- `docs/reports/WB-41.md`: what was built, the saved file's new shape with one whole example, each test and what
  fails it, what reads an old file and how, and anything left undone or uncertain.
