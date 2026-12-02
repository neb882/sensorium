# DC-01: pictures in the README

> **Status 2026-12-02:** done and merged. Report: `docs/reports/DC-01.md`. A new effect needs a setting in
> `tools/readme_pictures.py` and the grid made again, or `tests/test_readme.py` fails.

**Branch:** `dc-01-readme-pictures`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether someone who opens the repository can see what the project does before reading anything. The owner
asked for the README to carry useful pictures, as their fitbash and VOIP converter repositories do: a picture
near the top, a short "what it looks like" section, descriptive words on every picture, and one line saying
what the pictures show and how to make them again.

## Files

May touch: `README.md`, a new folder `docs/images/` (the pictures, and a `README.md` that names the source and
licence of the photograph in them), a new `tools/readme_pictures.py`, a new `tools/readme_screenshots.mjs`,
`tools/README.md`, a new `tests/test_readme.py`, `docs/reports/DC-01.md`.

May not touch: anything under `sensorium/`, `web/` (the page is photographed as it is), `tests/` other than
the new file, `docs/PROGRESS.json`, `CLAUDE.md`.

## Do

1. **The photograph.** The freely licensed photograph already in the repository is the one to use:
   `docs/reports/GP-01/photo-640x360.png`, a path through moss, CC0, with its source in
   `docs/reports/GP-01.md`. Copy it to `docs/images/source.png` and write its page's address, its author as
   the page gives it and its licence into `docs/images/README.md`. Use no other picture. No picture shows a
   person.
2. **`tools/readme_pictures.py`** makes, with the Python renderer and nothing outside the project's own
   environment:
   - `docs/images/effects.png`: the photograph unaltered and then through each built effect that changes a
     still picture, one tile each, in a grid four tiles wide, each tile labelled with the effect's name and
     the setting used. Take the effects from `sensorium.effects.all_effects()`, so that a new effect joins the
     grid by itself, with one table in the script giving each effect's setting for the picture. Choose each
     setting so that the effect is plain to see at the tile's size without being at the top of its range. An
     effect that does nothing to a still picture (one that needs earlier frames, or time) is left out of the
     grid and named in the README as "seen in video only". An effect with no setting in the table makes the
     script fail with a message that says so.
   - `docs/images/profile.png`: the photograph through `web/profiles/ketamine.json` at intensity 0, 0.5
     and 1, side by side and labelled.
   - Every render is repeatable (seed 0), so running the script twice gives the same files, byte for byte.
3. **`tools/readme_screenshots.mjs`** photographs the page from this checkout with Playwright, as the page's
   tests start it (`web/tests/support.mjs` shows how to serve and open it; do not change that file):
   - `docs/images/page.png`: at 1280 by 800, with the photograph chosen, the effect `chromatic-aberration`
     picked from the list and its slider moved so that the change is plain.
   - `docs/images/phone.png`: at 390 by 844, the same, as one picture.
   Light colours for both.
4. **The README.** Keep everything true that it says now, and bring it up to date where it is not (read
   `docs/PROGRESS.json` and `CLAUDE.md` for what is built). In this order:
   - the name and the two or three sentences on what the project is, with the statement that the output is an
     approximation that nobody has rated and that the project gives no information on taking anything;
   - `docs/images/effects.png`, as a link to the published page;
   - "What it looks like": the page (`page.png`, with `phone.png` beside or under it) and the first
     substance profile (`profile.png`, with a sentence that its strengths are guesses set against one
     reference video and are being reworked);
   - one line on what the pictures show (the photograph's subject, its licence, where its source is written)
     and how to make them again (the two commands);
   - then the status, the commands and the list of documents, as now.
   Every picture has words for someone who cannot see it, saying what is in it, as the owner's other
   repositories do. Relative links only. Plain words, one statement a sentence (`CLAUDE.md`, "Writing the
   documents").

## Done when

- `uv run pytest` passes with a new `tests/test_readme.py`, checked by breaking what it covers:
  - every picture the README links exists in the repository and is under 1 MB;
  - every picture has words of at least 40 characters;
  - `docs/images/README.md` names a licence and a source address for the photograph;
  - the README still says the output is an approximation and that nobody has rated it.
- `npm test` still passes.
- Running `tools/readme_pictures.py` twice gives the same bytes (say how you checked).
- You have opened every picture and say in the report what each shows. If a tile shows no visible change,
  raise its setting and say so.

## Report

`docs/reports/DC-01.md`, on the order's branch: the commands, the settings chosen for each effect and why,
what each picture shows, each break and the test it failed, and the CI run's result and head commit for both
jobs. Do not say whether any picture resembles what a person sees.
