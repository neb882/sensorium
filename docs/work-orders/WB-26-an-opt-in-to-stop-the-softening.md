# WB-26: an opt-in that stops the page softening flashing

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `wb-26-guard-opt-in`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high
effort). Files under `web/`, `web/README.md`, and the lines of `CLAUDE.md` and `docs/TESTS.md` named below.

**Why.** The owner asked on 2026-12-02 for a way to switch the page's flash guard off: it turns the effects down on
videos they want to watch whole. `CLAUDE.md`'s rule asks for "a warning, and a cap or an opt-in", so an opt-in with
its warning keeps to it. The command line has one already (`--allow-flicker`).

## Do

1. **A tick box** in the page, beside the guard's words and also reachable when no words show (near the flash box,
   `#flash-gate`, or under the picture: your choice, in the page's own style), labelled in plain words, such as
   "Don't turn the effects down when the picture flashes". Its warning sits beside it, in the words the page
   already uses: flashing pictures can trigger seizures in people with photosensitive epilepsy.
   - Off at every page load. It is never remembered (no storage of any kind).
   - Ticked: the guard (`web/lib/guard.js`) draws with `d` 1 always, does not act, and shows none of its own words
     ("turned down", "Try the effects again"). The page goes on counting flashes as it does now, and the note that a
     video flashes by itself still shows.
   - Unticked again: the guard starts afresh (as a new load starts it, `d` 1), and acts again from the next frame.
   - It does not change the flash box (`#flash-ok`), which lets a profile that can flash be drawn at all. Say in the
     report how the two read side by side, and keep both.
2. **`web/README.md`,** "The flash guard": the opt-in, in a few sentences. **`CLAUDE.md`,** the rule "No render
   reaches a person ...": in its "Not held" sentence, add that the page's softening can be switched off by a visitor
   with the tick box (WB-26). Change nothing else there.

## Checks (few)

- `web/tests/guard-page.test.mjs` (or a new file beside it): with the made-up flashing effect on a recorded video,
  the box off softens as today; ticked, every draw has `d` 1 and no guard words show; unticked, the guard acts
  again. A reload has the box off. Break the reset on untick (leave `d` where it was) and see the test fail.
- At the three phone sizes nothing scrolls sideways and the box is at least 40 pixels high (`phone.test.mjs`).
- `web/tests/ui.test.mjs` if it pins the page's controls.
- CI runs the whole suite; run the tests of what you touched before a commit.

## Report

`docs/reports/WB-26.md`, short, with a screenshot of the box and its warning as a JPEG under 400,000 bytes. A row in
`docs/TESTS.md` if you add a test file.
