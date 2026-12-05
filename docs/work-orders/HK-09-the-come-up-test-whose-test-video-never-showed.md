# HK-09: a press made while the sample picture is fetched was dropped

> **Status 2026-12-05:** done by the main session the same day, without a builder: the change was smaller than its
> order. A reader read the first draft of this order and found the cause, which is written in below.

**Why.** `web/tests/come-up.test.mjs`, "a first visit to a video starts with a third up and a third down, which is not
written to memory; a link made before WB-38 has no come-down", failed on 2026-12-05 on a head whose diff does not
touch it (the session branch at 01709bc, run 47571959234, `browser (1)`, job 145836762572). The other 522 tests of the
job passed. Its second `loadTestVideo` (line 193, after the page is opened again by a link) pressed `#test-video`, and
`#transport` stayed hidden for the whole 15 seconds, with no console error and no message.

**The cause (found by the reader in the code, then shown by a test).** The page's opening load of the sample picture
is `loadPicture(await (await fetch('sample.png')).blob())` (`web/app.js`, the end of `start`). `loadPicture` takes its
number from `state.pictureSeq` only when it runs, which is after the fetch. While the fetch is on its way nothing holds
a number. A press on the test video in that time took the earlier number, and the sample picture then took the later
one:

- where the picture came first, the test video found a later number and gave way in silence (line 1452): the CI
  failure;
- where the test video came first, the picture replaced it a moment later.

The test's waits did not cover the opening load: `ready` waits for `#status` and `data-link` is set when the link is
applied, both before the sample picture is asked for.

It is a fault of the page, and a narrow one. A visit opens on the still picture only in a tab that asks for it (the
tests' `openPage`) or where the test video cannot be made, so a visitor could meet it only in the second case.

**The mend.** `start` reads `state.pictureSeq` before the fetch and shows the sample picture, or its message, only if
no later load took a number meanwhile.

**The test.** `web/tests/opening.test.mjs`, "a choice made while the sample picture is still being fetched is kept":
it holds `sample.png` back, presses the test video, lets the picture through, and holds that the test video is still
on show. It fails without the mend (seen) and passes with it.

**Not done.** The come-up test itself is unchanged. The first draft's other leads were ruled out by the reader: a
profile load takes `state.profileSeq`, the press cannot land before its listener, and `openTestClip()` is one fetch
and one decode.
