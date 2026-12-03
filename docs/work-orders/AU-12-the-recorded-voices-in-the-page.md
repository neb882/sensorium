# AU-12: the recorded voices in the page, nearer and farther, deeper, and the page's deliriant draft with them

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `au-12-recorded-voices-page`, from `ccr-3336c323-o8d9o0`. **For:** builder.
`sensorium/sound/effects/auditory_hallucination.py`, files under `web/lib/sound/` and `web/lib/profile.js`, their
tests, `docs/drafts/`, `web/profiles/dph-datura-draft.json`, `tests/golden/dph-datura-draft.json`, and the documents
named below. Not `web/app.js` (WB-30 is changing it on `wb-30-switch-and-come-up`); if a line there must change, keep
it to that line and say so in the report.

**Why.** The owner liked the voices cut from the LibriVox readings (`recorded`, AU-08) in the deliriant, and asked on
2026-12-03 for the appropriate improvements to them and for them on the live page. The page does not play them: it
refuses a profile that sets `recorded` (`SOUND_PARAMS_LACKING` in `web/lib/profile.js`). Reply 036
(`docs/exchange/036-wordless-voices-beside-the-references.reply.md`) heard no word come through, and named what
differs from the references' voices; `docs/drafts/dph-datura-13.json` took its settings and a room. Reply 038
(`docs/exchange/038-the-newest-drafts-eyes-and-ears.reply.md`, part 2, on the `exchange` branch until the orchestrator
merges it) says the deliriant's blinks come too often and stay shut too long, and its drifting bends straight door
frames into S-curves.

## Do

1. **Two parameters on `auditory-hallucination`, in Python** (reply 036, differences 2 and 3). Each at its default
   gives today's samples exactly, so every draft and test made before keeps its sound.
   - `vary` (0 to 1, default 0, character): how far a phrase's nearness moves from the voice's own, phrase to phrase,
     drawn for each phrase from the whole-number hash on a stream no other draw uses: `near` plus the voice's `nearer`
     plus `vary` times a draw from -1 to 1, held to 0 to 1. At 0.4, one phrase can be at the ear and the next through
     the wall.
   - `deep` (0 to 12, default 5, character): how many semitones a deep voice's recorded murmur may be moved down,
     in place of the constant `DEEP_SHIFT` (5). Reply 036 asked for 4 to 8.
   - Grains stay 60 to 150 ms: longer ones may let a word through, and nobody can listen here.
   - Docstrings, `docs/SOUND.md`'s section on the voices, and `web/sound-effects.json` written again by
     `uv run sensorium effects --sound --json --output web/sound-effects.json` (never by hand).
2. **The page plays recorded phrases.** Port the recorded path (`recordings`, `recording_for`, `semitones`, `grains`,
   `assemble`, `predict`, `whisper`, `recorded_sound`) and the two new parameters to
   `web/lib/sound/auditory-hallucination.js`.
   - The readings are read from `sounds/voices/` by relative URL, only when the profile sets `recorded` above 0 at
     some intensity, decoded at 24000 a second without resampling (an `OfflineAudioContext` of that rate), once a page,
     and handed to the sound worker. FLAC is lossless: check that the decoded samples equal what `sensorium.io.read_sound`
     reads, and say in the report what you found.
   - The FFTs of `predict` and `whisper` in plain JavaScript (sizes are powers of 2), no library.
   - If the readings cannot be read, the page says so in the sound's line and plays those phrases made in code, as
     `recorded` 0 would; nothing is refused.
   - `recorded` comes out of `SOUND_PARAMS_LACKING`, and the page gets sliders for `recorded`, `vary` and `deep` as for
     any sound parameter.
   - **Held to the Python:** the page's track with `recorded` 1, `vary` 0.4 and `deep` 7 is the Python's `render_sound`
     of the same input within the tolerance the sound tests already use (`web/tests/sound.test.mjs` or a new test file,
     as the others do), for a whisper-heavy and a murmur-heavy setting, and under the caps.
3. **A new draft, `docs/drafts/dph-datura-14.json`:** dph-datura-13 with these values at intensity 1 (below 0.5 the
   curves stay as dph-datura-13's, between 0.5 and 1 they run straight to these):
   - `auditory-hallucination`: `vary` 0.4, `deep` 7 (held at every intensity).
   - `blinks`: `every` 7.5 (was 4.0), `shut` 0.35 (was 0.6) (reply 038, part 2, difference 3).
   - `drifting`: `amount` 0.006 (was 0.02), `size` 0.08 (was 0.15) (reply 038, part 2, difference 1).
   - Its row in `docs/drafts/README.md`, with each figure's source and standing (guessed).
4. **The page's deliriant draft:** `web/profiles/dph-datura-draft.json` becomes dph-datura-14's copy (effects and sound
   list), its `about` naming it; `tests/test_sound_render.py`'s `PAGE_DRAFTS` maps it to `dph-datura-14.json`; its
   hashes in `tests/golden/` written again, after you have looked at the frames (`CLAUDE.md`, "Checks").
5. **Renders for the orchestrator.** `out/au12/`: dph-datura-14 at intensity 1 over `out/showcase/deliriant-in.mkv`
   (in the main checkout at `/home/user/sensorium/out/`; it is not in git) with `sensorium render`, then an AAC MP4 of
   it, with the flash line and the last line of `sensorium loudness MP4 --against out/showcase/deliriant-in.mkv`.
   Three stills of it as JPEG under 400 KB in `docs/reports/AU-12/`, one in a blink if there is one.
6. **Documents.** `web/README.md`: the voices section says the page plays recorded phrases, what it loads and when.
   `CLAUDE.md`: the sentences that say the page does not play recorded voices or name `dph-datura-draft`'s source.
   `docs/TESTS.md`: the rows of the test files touched. `docs/SOUND.md` as in step 1.

## Checks (few)

- The quick tests and the touched test files pass before each commit; the whole suite and the browser tests in CI on
  the head.
- Break check: in the page's recorded path, change one draw (for example the grain's place), and the test held to the
  Python must fail; set `vary`'s default to 0.1, and a test that holds `recorded` 0 to AU-05's samples must fail.

## Report

`docs/reports/AU-12.md`: what changed, what the decode check found, the tests and the breaks that failed them, the
flash and loudness lines, the CI run on the head (conclusion and SHA), and anything left undone.
