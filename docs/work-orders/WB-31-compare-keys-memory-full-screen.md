# WB-31: compare with the original, keys, remembered settings, full screen

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). For Astra (`AGENTS.md`), after WB-32 has merged (both change `web/app.js`).

**Branch:** `astra-wb-31`, from `origin/main`.

**Why.** Tuning by eye and ear needs a quick before and after. Today a visitor must drag the intensity to 0 and back,
and the page forgets everything on reload.

## Do

1. **Compare.** While a button under the picture is held, or the `C` key is held, the page shows the input picture
   and plays the input's sound (levelled if AU-16's box is ticked). On release it returns to the effects, with no
   new render of the sound.
2. **Keys.** Ignored while typing in a field. A "Keys" line under the transport lists them.

   | Key | What it does |
   |---|---|
   | Space | Play and pause |
   | Left, Right | 5 seconds back or on |
   | Up, Down | Intensity up or down by 0.05 |
   | C (held) | Compare with the original |
   | F | Full screen |
   | M | The changed sound on or off |
   | 1 to 9 | The profiles in the list's order |
3. **Memory.** `localStorage`, with every read and write in try/catch, remembers the profile, the intensity, the
   come-up, the sound box, levelling and the draw size. Never remembered: the tick boxes that let flashing through
   (`#flash-ok`, `#guard-off`). They are asked each visit.
4. **Full screen.** A button on the stage puts the picture alone in full screen, with the transport shown on hover.
5. `web/README.md` and the page's own help text.

## Checks

Browser tests: holding `C` shows a frame equal to intensity 0's and releasing restores the other. Each key does its
action. A reload restores the remembered settings and not the flash opt-ins. Break check: let `#guard-off` be
remembered, and a test must fail.
