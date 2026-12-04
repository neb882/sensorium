# HK-05: the README and its pictures as the project stands

> **Status 2026-12-04:** written, read by a reader and mended; sent to a builder.
> **2026-12-04:** written by the main session at the owner's word ("update the GitHub readme and readme pics"). For a
> builder.

**Branch:** `hk-05`, from `ccr-3336c323-o8d9o0` at 6a4233f or later.

**Why.** The top-level `README.md` is what a visitor to the repository reads first. It still describes the project of
2 December:

- Its profile picture (`docs/images/profile.png`) shows only the first ketamine version, "slightly darker" and "darker
  and greyer". The page now lists six profiles (`web/profiles/index.json`): drafts for psilocybin, LSD, DMT and the
  deliriant (diphenhydramine and datura), a ketamine draft and the first ketamine version.
- The two pictures of the page (`page.png`, `phone.png`) predate the flash notice (FL-07, WB-36), the test video the page
  opens on (WB-39), the come-up and come-down (WB-30, WB-38), Save in the main row and sound in the page (WB-28).
- Most of what the drafts look like now comes from the four effects only the page draws (`web/prototypes.json`:
  apparitions, geometry, projections, transformations). The Python cannot draw them, so the README shows none of them.

## Do

A reader went through this order against the page on 2026-12-04; the steps below are the ones that work.

1. **A picture of the six profiles** (`docs/images/profiles.jpg`, replacing `profile.png`), drawn by the page.
   - The input is one frame of the forest clip: <https://archive.org/details/postfire15years>, the file `postfire2.webm`
     (`https://archive.org/download/postfire15years/postfire2.webm`), CC0, a drone flight over a burnt hillside with dead
     trunks and no people. Fetch it into `out/` if it is not there. Take the frame at 8 seconds (the one the FX-43 strips
     use), scaled to 640 by 360 with Lanczos, and commit it as `docs/images/forest.png`. It is about 433,000 bytes: add it
     to `tests/large_files.json`.
   - Rows in the order of `web/profiles/index.json`, each labelled with the profile's `name` (`ketamine` as "ketamine,
     first version"). Columns: the frame unaltered, then 0.25, 0.5, 0.75 and 1, each labelled with its intensity.
   - Draw every tile with the page's own API, `window.sensorium.render(image, profileJSON, intensity, {}, { allowFlicker:
     true, seconds: 2 })` (as `web/tests/pagetools.mjs`'s `pageRender` does), in the browser the page's tests use, from the
     raw `web/profiles/*.json` objects. This is the profiles as made, not with reduced flashing.
   - Tiles of 320 by 180, one JPEG under 400,000 bytes (the reader measured 287,350 bytes at quality 68 and 331,557 at 75).
2. **The two pictures of the page, again**, as JPEGs: `docs/images/page.jpg` at 1280 by 800 and `docs/images/phone.jpg` at
   390 by 844, each under 400,000 bytes (Playwright's `screenshot({ type: 'jpeg', quality })`; a PNG of the computer's
   page is over 1 MB). Delete `page.png` and `phone.png` and `page.png`'s entry in `tests/large_files.json`. The steps:
   - open the page and click `#flash-reduce`, then wait until `#flash-notice` is hidden;
   - `choosePicture(page, docs/images/forest.png)` (`web/tests/uitools.mjs`; it works on the hidden file input);
   - click the chip whose text is `LSD` in `#substances .chip`, then `setSlider(page, '#intensity', 0.75)`;
   - wait until `#transport` is hidden and then 1.5 seconds (`draws` and `drawnAfter` say nothing while the test video
     plays), then take the pictures.
   The page's colours do not follow `colorScheme`; do not say "light colours" anywhere.
3. **One tool** for the page's pictures: rewrite `tools/readme_screenshots.mjs` to write items 1 and 2, and say in its
   header what it writes and from what. `tools/readme_pictures.py` keeps `effects.jpg` and stops writing `profile.png`.
   Run it again: its output no longer equals the committed `effects.jpg` (393,017 bytes against 392,199, the reader's
   run), so commit the new file, look at it, and write the README's alt text for it again from what you see.
4. **The README's text.** Keep its shape and its rules (`CLAUDE.md`, "Writing the documents", and the hard rules on
   accuracy, dosing and licences). Change what is out of date:
   - "What it looks like": the page opens on its test video with a flash notice first, plays a profile's sound over a
     video, can bring the effects up and down over a video (the come-up and come-down), and saves a picture or a video.
     Say what each picture shows, and that the page's pictures are with "Reduce flashing" chosen.
   - Replace the paragraph on ketamine with the six profiles and `profiles.jpg`.
   - Say that four effects are drawn by the page only (`web/prototypes.json`: apparitions, geometry, projections,
     transformations), that the Python grid cannot show them, and where they are in `profiles.jpg` (geometry and
     transformations in the DMT row; apparitions and projections in the deliriant row, faint on a still, seen in video).
   - "Status": what is built, from `CLAUDE.md`'s opening. Every draft's figures are guesses that nobody has rated.
   - Every picture keeps alt text that says what it shows, written from looking at it.
   Do not add a dosing word, a milligram figure or any instruction. Do not claim the output is accurate.
5. **`docs/images/README.md`**: the new files, how each is made, and the forest frame's source and licence, as the moss
   photograph's are written. Also bring `tools/README.md` (lines 31 and 32) and `docs/TESTS.md` (line 136) up to date
   where they name `profile.png` or the old screenshot steps.
6. **Tests** (`tests/test_readme.py`): the set of linked pictures (line 32) and the script tests (line 104 on) follow
   the files; add a test that `forest.png`'s source and licence are named, as
   `test_the_photograph_names_its_licence_and_its_source` does for the moss. Nothing else new.

## Checks

- The quick tests and `tests/test_readme.py`, `tests/test_file_sizes.py` pass; CI passes on your head.
- Look at every picture you commit before committing it. Say in the report what each shows, tile by tile for
  `profiles.jpg` and `effects.jpg`, in a line each. Do not say whether it is plausible.
- Give each file's size in bytes in the report (`docs/reports/HK-05.md`).
