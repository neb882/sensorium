# AU-08: voices from recordings, scrambled past words

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". The sources changed the same day to LibriVox
> readings only, after the owner heard one and said it is good enough. Not read by `sn-reader`.

**Branch:** `au-08-recorded-voices`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high
effort).

**Why.** The owner asked on 2026-12-03 for freely licensed recordings of people talking and whispering, in place of
the voices made in code (AU-05). The decision is in `docs/PROGRESS.json` (2026-12-03): CC0 or public-domain files whose
speakers released them, cut so that no word survives, each credited beside it. The voices made in code stay.

## The recordings

LibriVox readings only: every LibriVox recording is in the public domain by the site's rule, its readers released
their own voices, and archive.org serves each file from a plain URL with no account. The owner heard the first one
on 2026-12-03 and said it is good enough.

| Kind | Item | Licence | Who speaks |
|---|---|---|---|
| reading | https://archive.org/details/ravenandpoemspoe_pc_librivox, section 02 ("Alone"), `ravenandotherpoems_02_poe.mp3` | CC0 in the item's metadata (`licenseurl`), read 2026-12-03 | a LibriVox volunteer reader, a male voice, median pitch about 118 Hz |

Find three more readers the same way, so that the voices that overlap are different people: two female voices and one
low male voice if there is one. Short poems suit (the Short Poetry Collection items, `spc...`). For each, read the
item's metadata (`https://archive.org/metadata/<item>/metadata`) and take it only if `licenseurl` is CC0 or the
public-domain mark. Put nobody else's recording in: no Freesound file, no music under a voice.

## Do

1. **The files,** in `web/sounds/voices/` so that the page can load them by relative URL and the Python reads the same
   copy. Each is cut to its best 20 to 40 seconds of speech, made mono, resampled to 24000 samples a second and stored
   as FLAC. `web/sounds/voices/SOURCES.md` has one row a file: the item's page, the licence its metadata states, the
   reader as LibriVox credits them, the date it was read, and what was cut and changed. List any file over 400,000
   bytes in `tests/large_files.json`.
2. **A parameter, `recorded`,** on `auditory-hallucination` (0 to 1): the share of phrases made from the recordings;
   the rest are made in code as now. A murmur phrase plays the grains as recorded. A whisper phrase (by the effect's
   `whisper` share) is the same grains made into a whisper: each grain's spectral shape is found by linear prediction
   (order 24 at 24000 a second, over 20 ms frames) and played back over white noise from the lattice hash, so the voice
   keeps its vowels and loses its pitch. Phrases, pauses, the share of time spoken (`talk`), distance (the wall), place between
   the ears and level are as AU-05 makes them.
3. **Scrambled past words.** A recorded phrase is a run of grains, each 60 to 150 ms long, cut at points drawn at random
   (not at dips in the energy), with 8 to 10 ms raised-cosine fades. Each grain comes from a place drawn at random in a
   file of its kind. No grain lies within 1 second of the previous grain's place in the same file. A third of a
   whisper's grains are reversed, and half of a murmur's. [Changed on 2026-12-03, during the build, from 80 to 220 ms
   cut where the file's short-time energy is low, after an adviser's review: dips fall between words, so cuts at dips
   isolate short words ("and", "the", "of") whole. Most grains of 60 to 150 ms cut at random hold part of a syllable.]
   Each phrase is shifted in pitch by resampling, by up to 3 semitones either way, drawn per phrase, and a deep voice
   (the effect's murmurs whose drawn pitch is under 120 Hz in AU-05's terms) by up to 5 semitones down. All draws come from
   the lattice hash with the effect's one seed, as AU-05 does, so renders are repeatable and the page can repeat them.
4. **Defaults.** `recorded` 0, so nothing that exists changes. `docs/drafts/dph-datura-11.json`: dph-datura-10 with
   `recorded` 1. Its values are guessed.
5. **Documents.** `docs/SOUND.md`: the entry's row and "What is built". `CLAUDE.md`: in "Nothing here conflicts with
   GitHub's policies", the bullet "Nobody else's work" gains: except LibriVox readings, which are public domain and
   whose readers released them, credited in `web/sounds/voices/SOURCES.md`. Change nothing else there. Read GitHub's Acceptable Use Policies
   and the terms for Pages again, as `CLAUDE.md` asks before sound made by others is added, and say in the report what
   you read and that nothing conflicts (or what does). `README.md`: one line saying where the voices come from.

## Checks (few)

- Repeatable: the same seed gives the same samples. `recorded` 0 gives AU-05's samples exactly.
- No grain longer than 150 ms of the source, no two grains in a row within 1 second of each other in a file, and cut
  points not tied to the energy (read through a test hook). Break each rule and see a test fail.
- Over silence and over a quiet room clip, the guard holds the caps (`sensorium loudness`), as AU-05's tests do.
- The draft at intensity 0 gives the input.
- For the look-and-listen check: `out/au08/room.mkv` (the AU-05 room clip through dph-datura-11 at 1) and
  `out/au08/voices-alone.wav`, each measured with `sensorium loudness` against its input, and the clip counted with
  `sensorium flash`.

## Report

`docs/reports/AU-08.md`, short: how a recorded phrase is made, the files and their rows, what was read of GitHub's
policies, and what was not verified. Nobody here can tell by ear whether a word survives: say so.
