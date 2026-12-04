# HK-05: the README and its pictures as the project stands

> **Status 2026-12-04:** written, not started.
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

1. **A picture of the six profiles** (`docs/images/profiles.jpg`, replacing `profile.png`), drawn by the page.
   - The input is one frame of the forest clip: <https://archive.org/details/postfire15years>, CC0, a drone flight over a
     burnt hillside with dead trunks and no people. Fetch it into `out/` if it is not there. Take the frame at 8 seconds
     (the one the FX-43 strips use), at 640 by 360, and commit it as `docs/images/forest.png`, under 400,000 bytes.
   - Rows in the order of `web/profiles/index.json`, each labelled with the profile's `title` or name. Columns: the frame
     unaltered, then 0.25, 0.5, 0.75 and 1, each labelled with its intensity.
   - Draw every tile with the page's own API (`window.sensorium.render(image, profile, intensity, {}, { allowFlicker:
     true, seconds: S })`), as `web/tests/pagetools.mjs`'s `pageRender` does, in the browser the page's tests use. Choose
     one `seconds` for every tile (2 is a fair choice, so that the effects that move with time have moved) and say which.
   - One JPEG under 400,000 bytes.
2. **A picture of the four effects only the page draws** (`docs/images/page-effects.jpg`), from the moss photograph
   (`docs/images/source.png`): the photograph unaltered, then each of `web/prototypes.json`'s effects at one setting each,
   labelled with the name and the setting. Choose settings that are plain at the tile's size and below the top of each
   range, as `tools/readme_pictures.py` does for the Python's. One JPEG under 400,000 bytes.
3. **The two pictures of the page, again** (`page.png` at 1280 by 800, `phone.png` at 390 by 844), through
   `tools/readme_screenshots.mjs`. Answer the flash notice with "Reduce flashing" first. Choose `docs/images/forest.png`
   as the picture and the LSD draft at 0.75, so that the list of profiles, the intensity slider and a draft's look are in
   view. Each a PNG under 1 MB; update `tests/large_files.json` for any file over 400,000 bytes.
4. **One tool** for the page's pictures: extend `tools/readme_screenshots.mjs` to write all four of items 1 to 3 (or add a
   second script beside it), and say in its header what it writes and from what. `tools/readme_pictures.py` keeps
   `effects.jpg` and stops writing `profile.png`. Run it again: if an effect built since 2026-12-03 has no setting, the
   script stops and names it; give it one.
5. **The README's text.** Keep its shape and its rules (`CLAUDE.md`, "Writing the documents", and the hard rules on
   accuracy, dosing and licences). Change what is out of date:
   - "What it looks like": the page opens on its test video with a flash notice first, plays a profile's sound over a
     video, can bring the effects up and down over a video (the come-up and come-down), and saves a picture or a video.
     Say what each picture shows. Replace the paragraph on ketamine with the six profiles and `profiles.jpg`.
   - Say that four effects are drawn by the page only, and show `page-effects.jpg`.
   - "Status": what is built, from `CLAUDE.md`'s opening. Every draft's figures are guesses that nobody has rated.
   - Every picture keeps alt text that says what it shows, written from looking at it.
   Do not add a dosing word, a milligram figure or any instruction. Do not claim the output is accurate.
6. **`docs/images/README.md`**: the new files, how each is made, and the forest frame's source and licence, as the
   moss photograph's are written.
7. **Tests** (`tests/test_readme.py`): the set of linked pictures (line 32) and the script tests (line 104 on) follow
   the files; add a test that `forest.png`'s source and licence are named, as
   `test_the_photograph_names_its_licence_and_its_source` does for the moss. Nothing else new.

## Checks

- The quick tests and `tests/test_readme.py`, `tests/test_file_sizes.py` pass; CI passes on your head.
- Look at every picture you commit before committing it. Say in the report what each shows, tile by tile for the two
  grids, in a line each. Do not say whether it is plausible.
- Give each file's size in bytes in the report (`docs/reports/HK-05.md`).
