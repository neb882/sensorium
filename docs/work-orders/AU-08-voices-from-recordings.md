# AU-08: voices from recordings, scrambled past words

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Waits for the recordings, which the owner
> downloads (Freesound gives original files only to signed-in users). Not read by `sn-reader`.

**Branch:** `au-08-recorded-voices`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high
effort).

**Why.** The owner asked on 2026-12-03 for freely licensed recordings of people talking and whispering, in place of
the voices made in code (AU-05). The decision is in `docs/PROGRESS.json` (2026-12-03): CC0 or public-domain files whose
speakers released them, cut so that no word survives, each credited beside it. The voices made in code stay.

## The recordings

The orchestrator puts the files in `out/voices/` with their pages. The search of 2026-12-03 picked these (licences
read on each page that day):

| Kind | Page | Licence | Who speaks |
|---|---|---|---|
| whisper | https://freesound.org/people/geoneo0/sounds/193809/ | CC0 | the uploader, layered four times |
| murmur (group) | https://freesound.org/people/IENBA/sounds/653920/ | CC0 | a small group performing walla |
| murmur (two, hushed) | https://freesound.org/people/SpliceSound/sounds/260124/ | CC0 | two adults; the page does not say more |
| murmur (deep) | https://freesound.org/people/dynamique/sounds/536967/ | CC0 | the uploader, mumbling |
| murmur (deep, reading) | https://archive.org/details/ravenandpoemspoe_pc_librivox, section 02 | CC0 (item metadata); LibriVox's own rule is public domain | a LibriVox volunteer reader |

Read each page again before committing its file, and record what it says.

## Do

1. **The files,** in `web/sounds/voices/` so that the page can load them by relative URL and the Python reads the same
   copy. Each is cut to its best 10 to 30 seconds, made mono, resampled to 24000 samples a second and stored as FLAC.
   `web/sounds/voices/SOURCES.md` has one row a file: its page, licence as the page states it, who speaks as the page
   states it, the date the page was read, and what was cut and changed. List any file over 400,000 bytes in
   `tests/large_files.json`.
2. **A parameter, `recorded`,** on `auditory-hallucination` (0 to 1): the share of phrases made from the recordings;
   the rest are made in code as now. A whisper phrase takes whisper files and a murmur phrase takes murmur files, by
   the effect's `whisper` share. Phrases, pauses, the share of time spoken (`talk`), distance (the wall), place between
   the ears and level are as AU-05 makes them.
3. **Scrambled past words.** A recorded phrase is a run of grains, each 80 to 220 ms long, cut where the file's short-time
   energy is low, with 10 ms raised-cosine fades. Each grain comes from a place drawn at random in a file of its kind.
   No grain lies within 1 second of the previous grain's place in the same file. A third of the grains are reversed.
   Each phrase is shifted in pitch by resampling, by up to 3 semitones either way, drawn per phrase. All draws come from
   the lattice hash with the effect's one seed, as AU-05 does, so renders are repeatable and the page can repeat them.
4. **Defaults.** `recorded` 0, so nothing that exists changes. `docs/drafts/dph-datura-11.json`: dph-datura-10 with
   `recorded` 1. Its values are guessed.
5. **Documents.** `docs/SOUND.md`: the entry's row and "What is built". `CLAUDE.md`: in "Nothing here conflicts with
   GitHub's policies", the bullet "Nobody else's work" gains: except sound files their makers released as CC0 or public
   domain, credited in `web/sounds/voices/SOURCES.md`. Change nothing else there. Read GitHub's Acceptable Use Policies
   and the terms for Pages again, as `CLAUDE.md` asks before sound made by others is added, and say in the report what
   you read and that nothing conflicts (or what does). `README.md`: one line saying where the voices come from.

## Checks (few)

- Repeatable: the same seed gives the same samples. `recorded` 0 gives AU-05's samples exactly.
- No grain longer than 220 ms of the source, and no two grains in a row within 1 second of each other in a file
  (read through a test hook). Break each rule and see a test fail.
- Over silence and over a quiet room clip, the guard holds the caps (`sensorium loudness`), as AU-05's tests do.
- The draft at intensity 0 gives the input.
- For the look-and-listen check: `out/au08/room.mkv` (the AU-05 room clip through dph-datura-11 at 1) and
  `out/au08/voices-alone.wav`, each measured with `sensorium loudness` against its input, and the clip counted with
  `sensorium flash`.

## Report

`docs/reports/AU-08.md`, short: how a recorded phrase is made, the files and their rows, what was read of GitHub's
policies, and what was not verified. Nobody here can tell by ear whether a word survives: say so.
