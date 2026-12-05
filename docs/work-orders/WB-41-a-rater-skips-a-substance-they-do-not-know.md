# WB-41: a rater skips a substance they do not know, a sitting can hold more than one substance, and a rater can leave a comment

> **Status 2026-12-05:** written by the main session. Read by a reader, whose findings are written in. Not started.
> **2026-12-05:** two asks of the owner. "some people might have lots of experience with one profile but not another.
> can you make an option that is something like 'skip, I have no exposure to this substance'". And: "maybe we can add
> an option for someone to input comments about their own experiences as far as replication accuracy goes". For a
> builder.

**Branch:** `wb-41`, from the commit this order is on.

**Why.** The rating page (`web/rate.html`, `web/rate.js`, `web/lib/sitting.js`; `docs/RATING.md` has the design, and
`web/README.md`, "The rating page", how it is built) runs one sitting on one set, `rate/sets/ketamine-1.json`, named in
`rate.js` line 10. It asks one question about the rater, `basis`, for the whole sitting. A rater who knows one
substance and not another has no way to say so, and when sets for the other profiles exist a sitting would ask them
about all of it. A rater also has no way to say in words what looked wrong. Read `docs/RATING.md` whole before
anything else.

## What to build

1. **A list of sets.** `web/rate/sets/index.json` lists the sets the page offers, in order, by name
   (`["ketamine-1"]` today). The page reads the list and each set it names, and checks each as it checks the one set
   today (the copies' sha256, the photograph). `rate.js` no longer names a set.
   - A set that fails its check is left out with one plain line, and the others are still offered. The line names no
     file and no set (the page shows a rater nothing that says what a clip is: `web/lib/sitting.js` lines 13 to 14,
     `rate.js` lines 5 to 8): "Part 2 of 3 could not be prepared and is left out", or the substance's name where the
     set could be read that far.
   - A list that is missing, is not a list or is empty, or of which every set fails, ends as a failed set ends today
     (`fail()`).
2. **A choice for each substance, before the first trial.** The page's first screen becomes:
   - The heading no longer names a substance: "Which is closer?". `document.title` likewise. The paragraph under it
     says what today's says without a count of pairs or a substance: pairs of clips, each 12 seconds, side by side;
     for each pair choose the clip closer to what you remember or know of the substance asked about, or say you see no
     difference; both are approximations and neither is right; the page does not say what either clip is. The
     paragraph on nothing leaving the device stays as it is.
   - The flash warning with its tick box stays, asked once for the whole sitting.
   - Then the sentence that stands above `basis` today (that "my own memory" in a saved file says something about the
     rater, and that the file is theirs), and under it one row for each set that passed its check: the substance's
     name (the set's `substance`), how many pairs it has and about how long it takes, and four choices, one of them
     chosen:
     - "My own memory" (`memory`)
     - "What I have read or watched" (`read-or-watched`)
     - "Rather not say" (`rather-not-say`; chosen at first, as today)
     - "Skip: I do not know this one" (`skipped`)
     "About how long" is worked out from the set: its trials times the clip's seconds, times 1.5 for choosing, in whole
     minutes, written "about N minutes". The 1.5 is a guess: say so in a comment and in `docs/RATING.md`.
   - The start button is off, with a line that says why, while every substance is skipped.
3. **The sitting** runs the substances that were not skipped, in the list's order.
   - Each runs as a sitting runs today, with its own count of every clip before one is shown, its own parity frame and
     its own seeded shuffle. A substance's count runs when that substance is started (after the first screen for the
     first, after the screen between two for the others), with the counting bar as today: full before that substance's
     first trial.
   - At every trial the page says which substance is asked about, as it does today.
   - **After a substance's last trial, a comment.** One screen with a heading that names the substance, a text box and
     one button, "Go on". The box's label: "Anything that looked wrong or was missing? (you may leave this)". Above it,
     in small words: "What you write is saved in your file and nowhere else. Write no amounts and nothing that says
     who you are." At most 2,000 characters (`maxlength`). The box is a `textarea` with its label tied to it.
   - **Between two substances** the page says which comes next and offers three buttons: start it, skip it, or stop
     here and save. "Stop here and save" goes to the end screen (`#done`) as the last trial does today, with the file's
     save button; `#left-out` shows if any clip of a rated substance was left out. A skip of the last substance left
     also goes to the end screen.
4. **The saved file.** `format` becomes `2`. The file's top holds what it holds today for the whole sitting (`kind`,
   `format`, `sitting`, `label`, `shown_size`) and a list `sets`, one entry for every set of the list that passed its
   check, in the list's order. A set that failed its check is not in the file.
   - A rated substance: `set`, `set_sha256`, `basis` (one of the first three values), `order_seed`, `parity`,
     `refused`, `trials` (each as today), and `comment`: the text of the box, trimmed, or `null` when it is empty.
   - A skipped one: `set`, `set_sha256`, `"basis": "skipped"`, and nothing else. A skip on the first screen and a
     skip between two substances are saved the same way: the file says only that the part was skipped.
   - One not reached because the rater stopped: `set`, `set_sha256`, `"basis": "not-reached"`, and nothing else.
   - A substance stopped part-way cannot happen: the page offers a stop only between substances.
   Nothing in the repository parses a saved file but `checkFile` in `web/tests/rate-page.test.mjs` (lines 126 to 157,
   `FILE_FIELDS` at line 16): bring it to the new shape. What a count of files does with a file of `format` 1 is words
   only, in `docs/RATING.md`, "Putting files together": a file of format 1 is read as one rated substance with no
   comment. A rated substance of a file is one sitting for the counts.
5. **One set behaves as today, with the new choices.** With only `ketamine-1` in the list the page shows one row. Its
   skip leaves nothing to rate, so the start button is off. After its last trial comes the comment, then the end.

## The code as it stands

- `rate.js` keeps the state of one set (`state.loaded`, the counts, `refused`, `trials`, `records`, `parity`,
  `orderSeed`; `countAll`; `begin` hides `#intro` and `#counting`). Make it hold a list, however is cleanest.
- Keep the names, arguments and returns of `loadSet`, `countClip`, `parityOf`, `createCounting` and what
  `window.__rate.loaded` gives for the set being rated: `web/tests/ratetools.mjs` (`setUpCounting`) and the CI job
  `rate-count` (`.github/workflows/test.yml`, about lines 237 to 269) use them. Do not change the workflow.

## Words

- The page's words give no amount of anything and say nothing of how often or how lately (`CLAUDE.md`, "No dosing or
  usage content"). "I do not know this one" and not a question about use.
- No profile's name, draft number, effect name or intensity is shown, as today. A substance's name is the set's
  `substance`, shown in its row, on the screens between and at each trial.
- Plain words, short lines. The rows work with the keyboard and a screen reader (a group with a name for each
  substance), and at 390 by 844. Every new button and choice passes the 40-pixel check (`checkPhone`,
  `rate-page.test.mjs` about line 311).

## Not in this order

- New sets. Only `ketamine-1` is real today; sets for the other profiles, a `make_set.py` that takes a profile with
  an effect only the page draws, a parity frame of each set's own (`parity.file` is `parity.png` for every set
  today), and what the rating page does with a clip over the flash limit now that flashing is warned of and not capped
  (`CLAUDE.md`), are the next order.
- A link to the rating page from the main page.
- Any change to what a trial shows or asks.

## The second set for the tests

Copy `web/tests/rate-set-24.json` and its folder by hand to a second short set under `web/tests/`, with its `name`
and `substance` changed (`make_set.py` takes no substance). Its `substance` must be a word that `forbidden()`
(`rate-page.test.mjs` lines 22 to 36) does not ban: that list bans every profile name of the set and bare
"psilocybin". Use "the second test substance" or the like, and say in the report what you chose. The tests' routes
serve `rate/sets/index.json` and the second set as they serve the first today.

## Files

`web/rate.html`, `web/rate.js`, `web/rate.css`, `web/lib/sitting.js`, `web/rate/sets/index.json` (new); the tests
`web/tests/rate-page.test.mjs`, `rate-refuse.test.mjs`, `rate-frames.test.mjs`, `ratetools.mjs`, `shoot_rate.mjs`,
`make_set.py` only if the list needs it, and the second test set under `web/tests/`; `docs/RATING.md`, `web/README.md`
("The rating page"), `docs/TESTS.md`'s rows; `docs/reports/WB-41.md`. Do not edit `web/rate/sets/ketamine-1.json` or
its folder, a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

In `docs/RATING.md` change: line 12's "One substance a sitting" (a sitting now asks about each substance the rater
did not skip, one after another; the main session records the decision in `docs/PROGRESS.json`); "The file a sitting
saves", with one whole example of format 2, and its "Left out" line, which now says any free text but the label and
the comments; "Putting files together" (the old format, and the rule for comments below); "What waits".

**The rule for comments, to write into `docs/RATING.md`:** a comment is a rater's own words and may say something
about them. A file handed in stays out of the repository, comments and all. The main session writes what a comment
taught it in its own words, with no amounts and nothing that says who wrote it. A comment can point at what to change
in a profile; it changes no figure's standing, which only the blind counts do.

HK-07 is merged into this order's commit. It changed `web/tests/rate-page.test.mjs` (the read of a set's own copy of a
profile, line 27) and `web/tests/make_set.py` (a helper that finds a profile's file): build on them.

## Checks

- Page tests, each failing without what it tests:
  - two sets in the list, the first skipped on the first screen: only the second's trials are shown, and the saved
    file holds both, the skipped one with `"basis": "skipped"` and no trials;
  - every substance skipped: the start button is off and says why;
  - two sets, the first rated, then "stop here and save": the file says `not-reached` for the second; and the same
    with "skip" between them: `skipped`, and the end screen shows;
  - each substance's `basis` is saved as chosen, and "Rather not say" is chosen at first;
  - a comment written after a substance is in the file under that substance, trimmed; an empty box is `null`; a
    comment is in no request the page makes (the test that holds that the page sends nothing still passes with a
    comment written);
  - a set that fails its check is left out with its line, which names no file and no set, and the other is offered;
    it is not in the file;
  - one set in the list: the sitting and its file's trials are as before this order (the file's new shape aside).
- The existing rating tests pass, changed only where the file's shape or the page's screens changed, each change
  with a sentence in the report. `/closer to ketamine/` (about line 216) becomes what the new words say.
- The quick tests of `CLAUDE.md`, and CI on your head, the whole run: read its conclusion and its head SHA yourself.
  A failed job is not run again.
- Pictures for the main session to look at, in `docs/reports/WB-41/`, JPEG under 400,000 bytes each: the first screen
  with two substances at 1280 by 800 and at 390 by 844, the comment screen, the screen between two substances, and
  the first screen with every substance skipped.
- `docs/reports/WB-41.md`: what was built, the saved file's new shape with one whole example, each test and what
  fails it, and anything left undone or uncertain.
