# WB-49: five small faults a first-time visitor meets

> **Status 2026-12-06:** written by the main session from a second model's look at the published page
> (`docs/exchange/037-the-page-on-a-real-graphics-card.reply.md`, part 6). Not started.
> **2026-12-06:** for a builder. Page only. No report file: your last message is the record, with the pictures under
> `out/` (not committed).

**Branch:** `wb-49`, from the commit this order is on.

**Why.** A second model opened the published page and the rating page fresh at 1280 by 800, 800 by 800 and 430 by
932 and listed what a first-time visitor trips over. Its list is a proposal. The main session takes the five below.
Two are left out on purpose: the picture staying pinned over a scrolled panel (it is pinned so that it can be seen
while a control moves), and words under the picture's icon buttons (a matter for the owner's eye). First see each
fault for yourself in the page as it is. If one is not there, say so and leave it.

## What to mend

1. **Two rows with one name.** A profile may use an effect twice. The deliriant draft's `sound` list has
   `auditory-distortion` twice, and under Tune, Sound, both rows read "Sound warps and echoes" with the same line under
   them. Where a list holds an effect more than once, each of its rows says which it is: "Sound warps and echoes, 1 of
   2" and "2 of 2". The same for the picture's list, and in "What am I seeing" if it lists an effect twice. A list with
   no effect twice reads as today.
2. **No word on what the page is.** On a fresh load the page goes from the word "sensorium" to the picture. Add one
   line in the header, beside or under the name: "What hallucinogens are reported to look and sound like, drawn over
   any picture or video." It is one line at 1280 wide and may wrap to two at 430. It does not push the picture down by
   more than 28 pixels at any of the three sizes. It must not make the flash notice, the picture or the controls move
   when a profile changes.
3. **An address broken in the middle of a word.** The credit under the test video and the one on the rating page print
   a long Wikimedia address that breaks mid-word ("commons.wi" / "kimedia.org"). Print the words "Wikimedia Commons" as
   a link to the same address in both places (`rel="noopener"`; a link to another site is allowed, a script or font
   from one is not). The credit keeps the title, the author and the licence in words.
4. **The rating page has no way back, and its names differ.** `web/rate.html` gets a link to the page (`./`) in its
   header: the name "sensorium", as the page's own header has it. Its sets' names take the page's capitals:
   Psilocybin, LSD, DMT, Deliriants, Ketamine. Find where the names come from (the sets' files or the script) and
   change the shown text only: a saved rating file's keys and the sets' folder names do not change.
5. **A line about a control that is not there.** The Save panel says "A smaller size, where one is offered, is quicker
   to save" when no size is offered (the 640 by 360 test video). Show the line only where the size choice is shown.

## Checks (page tests: new cases in the test files that cover each place today)

Each new case fails on the page as it is today.

1. The deliriant draft with Tune open: the two rows' headings differ and end "1 of 2" and "2 of 2". A profile with no
   effect twice has no "of" in any heading.
2. At 1280 by 800, 800 by 800 and 430 by 932: the line is in the header, inside the page, and the picture's top is at
   most 28 pixels lower than on `main` (measure `main` first and write the figures in the test).
3. No text node of the two credits holds "commons.wikimedia.org", each has a link whose address does, and at 430 wide
   neither credit is wider than the page.
4. The rating page has a link to `./` in its header, and the five names shown are the five above. A file saved by a
   sitting has the keys it had (the test that reads a saved file passes untouched).
5. With the test video the line is hidden. With a video for which a size is offered it is shown (use what
   the Save panel's tests use now).
6. Every test now in the files you touch passes untouched, but for one that pins a text you were told to change: say
   which. The quick tests of `CLAUDE.md`. CI on your head, the whole run, read by you. A failed job is not run again.
7. Pictures for the main session under `out/wb-49/` (not committed): the page at the three sizes before and after, the
   deliriant draft's Tune, Sound, and the rating page at 1280 and 430 wide. Look at each first. Say their paths.

## Files

`web/index.html`, `web/style.css`, `web/app.js`, `web/rate.html`, `web/rate.js` and the rating page's style if it has
its own, the page tests that cover these places, `web/README.md` (where it describes the header, the credits or the
Tune rows), `docs/TESTS.md` (the rows of the test files you touch). Do not edit an effect, a profile, a rating set's
files, anything under `sensorium/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`. Everything
under `web/` keeps to relative addresses for what it loads, with no build step and nothing loaded from another site.
