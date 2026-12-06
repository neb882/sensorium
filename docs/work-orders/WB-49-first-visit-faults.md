# WB-49: five small faults a first-time visitor meets

> **Status 2026-12-06:** written by the main session from a second model's look at the published page
> (`docs/exchange/037-the-page-on-a-real-graphics-card.reply.md`, part 6), then read by a reader the same day: its
> findings are written in (the first draft's link to another site and its change of capitals would each have failed
> tests that stand for a reason, and both are now mended another way or dropped). Not started.
> **2026-12-06:** for a builder. Page only. No report file: your last message is the record, with the pictures under
> `out/` (not committed).

**Branch:** `wb-49`, from the commit this order is on.

**Why.** A second model opened the published page and the rating page fresh at 1280 by 800, 800 by 800 and 430 by
932 and listed what a first-time visitor trips over. Its list is a proposal. The main session takes the five below.
Three are left out on purpose: the picture staying pinned over a scrolled panel (it is pinned so that it can be seen
while a control moves), words under the picture's icon buttons (a matter for the owner's eye), and the rating page's
names in the page's capitals (they come from the sets' files, which a sitting's saved file names by their hash, and
seven assertions pin them). First see each fault for yourself in the page as it is. If one is not there, say so and
leave it.

## What to mend

1. **Two Tune rows with one name.** A profile may use an effect twice. The deliriant draft
   (`web/profiles/deliriants-draft.json`) has `auditory-distortion` twice in its `sound` list, and under Tune, Sound,
   both rows read "Sound warps and echoes" with the same line under them. Where a list holds an effect more than once,
   each of its rows says which it is: the heading ends ", 1 of 2" and ", 2 of 2". This is for both lists' rows (a
   picture row's heading is the effect's name, about line 935 of `web/app.js`; a sound row's is its title, about line
   952). A list with no effect twice reads as today. The rows are also told apart when opened: `effectRow` keys
   `openRows` by kind and name, so opening one of the two opens both after the rows are built again. Key them by
   their place in the list as well. "What am I seeing" is not changed.
2. **No word on what the page is.** On a fresh load the page goes from the word "sensorium" to the picture. Add one
   line in the header's left column, beside or under the name: "What hallucinogens are reported to look and sound
   like, drawn over any picture or video." At 1280 and 800 wide it is one line and the picture's top does not move.
   At 430 it may wrap to two lines, and at 320 to three: the picture's top is then at most 28 pixels lower at 430 and
   40 at 320 than it is today. The header's About button stays where it is.
3. **A credit's address broken in the middle of a word.** The credit under the test video (`web/index.html`, line 58)
   and the one on the rating page (`web/rate.html`, line 45) print a long Wikimedia address that breaks anywhere
   ("commons.wi" / "kimedia.org"), by `.address { word-break }` (`web/style.css`, line 93, and `web/rate.css`, line
   85). The address stays as text, without its scheme, and is not made a link: no file under `web/` may name another
   site but the Effect Index (`web/tests/ui.test.mjs`, about lines 555 and 569). Make it break only after a slash, a
   colon or an underscore: a `<wbr>` after each in the two spans, and the style changed so that a break comes
   mid-word only where a piece is still wider than the line. The text of each credit is the text it has today.
4. **The rating page has no way back.** `web/rate.html` gets a link to the page (`./`) with the words "sensorium",
   shown before a sitting starts and on its last screen, and not while a sitting is under way (a stray tap would lose
   the sitting, since nothing is stored). It is at least 40 pixels tall, as the rating page's controls are.
5. **A line about a control that is not there.** `#save-choices-note` (`web/index.html`, line 102) holds two
   sentences. The second, "A smaller size, where one is offered, is quicker to save", shows when no size is offered
   (the 640 by 360 test video). Put the second sentence in an element of its own and show it only where the size
   choice is shown (`showSaveSizes`, about lines 1424 to 1452 of `web/app.js`, already works out `shown`).

## Checks (page tests)

Each new case fails on the page as it is today.

1. In `web/tests/sound-page.test.mjs`: the page's deliriant draft with Tune, Sound open has two rows whose headings
   end ", 1 of 2" and ", 2 of 2", and opening the first leaves the second shut after the rows are built again (change
   the profile away and back, or what builds them again). A profile with no effect twice has no " of " in any heading
   of either list. A profile file loaded in the test with one picture effect twice (`chooseProfile`) numbers its two
   picture rows.
2. In `web/tests/test-clip-phone.test.mjs` or beside the header's tests: at 1280 by 800, 800 by 800, 430 by 932 and
   320 by 568 the line is in the header and inside the page, and the top of `#picture` at scroll 0 is no lower than
   today's by more than 0, 0, 28 and 40 pixels (measure today's first and write the figures in the test). The cases
   at 320, 360 and 390 wide now in that file pass untouched.
3. In `web/tests/test-clip-page.test.mjs` and `web/tests/rate-page-first-sitting.test.mjs`: each credit's text is
   today's (the cases at about lines 392 and 395, and 44, pass untouched), and at 430 and 320 wide every line box of
   the address ends after a slash, a colon or an underscore, or is the address's last (measure with a `Range` over
   the span's text, or say how you measured). Neither credit is wider than the page.
4. In `web/tests/rate-page-first-sitting.test.mjs`: before a sitting the link to `./` is shown and is 40 pixels tall
   or more; after the sitting starts it is not shown; on the last screen it is shown again.
5. In `web/tests/save-panel.test.mjs` (its 640 by 480 clip is offered sizes) the second sentence is shown, and with
   the sample picture or the test video (`web/tests/test-clip-page.test.mjs`) it is hidden while the first sentence
   stays.
6. Every test now in the files you touch passes untouched. The quick tests of `CLAUDE.md`. CI on your head, the whole
   run, read by you. A failed job is not run again.
7. Pictures for the main session under `out/wb-49/` (not committed): the page at 1280, 430 and 320 wide before and
   after, the deliriant draft's Tune, Sound, and the rating page's first screen at 1280 and 430 wide. Look at each
   first. Say their paths.

## Files

`web/index.html`, `web/style.css`, `web/app.js`, `web/rate.html`, `web/rate.js`, `web/rate.css`, the page tests named
above, `web/README.md` (where it describes the header, the credits, the Tune rows or the rating page's first screen:
about lines 882 and 1255), `docs/TESTS.md` (the rows of the test files you touch). Do not edit an effect, a profile, a
rating set's files, anything under `sensorium/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.
Everything under `web/` keeps to relative addresses, with no build step and nothing loaded from another site.
