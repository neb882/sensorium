# AU-14: `auditory-misinterpretation`, the clip's own sound heard as voices

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). Not read by `sn-reader`.

**Branch:** `au-14-misinterpretation`, from `ccr-3336c323-o8d9o0`. **For:** the sound lane.

**Why.** Deliriant reports hear voices in fans, wind and running water. The Effect Index has an entry,
<https://effectindex.com/effects/auditory-misinterpretation>: read it, link it, describe it in our own words. Today
the voices are added on top of the scene; this makes the scene itself speak.

## Do

1. **A new sound effect, Python and page, held to each other.** Now and then, for a phrase of 1 to 3 seconds, the
   clip's own sound is the carrier and the voices' band envelopes shape it (a vocoder):
   - Split the carrier into `bands` bands (6 to 24, log-spaced 150 Hz to 6 kHz). Give each band the level of the
     same band of a speech signal, so the wind takes the rhythm and vowels of speech.
   - The speech signal is AU-08's: grains of 60 to 150 ms cut from the LibriVox readings in `web/sounds/voices/`,
     shuffled so that no word survives. With `recorded` 0, it is AU-05's voices made in code.
   - Each band's level is smoothed over 10 to 20 ms. The phrase fades in and out over 80 ms.
   - The shaped sound's level, block by block, is held to the carrier's own. Where the carrier is silent, nothing
     speaks. That is the effect: only real sound can be misheard.
   - Parameters: `amount` (how much of the phrase replaces the carrier), `every` (seconds between phrases on
     average), `length` (seconds), `bands`, `recorded`. Phrases are placed by the hash, as the knocks are.
2. **`docs/drafts/dph-datura-17.json`:** dph-datura-15 with it after `auditory-suppression`: none below intensity
   0.3, `amount` 0.5 at 0.5 and 0.8 at 1, `every` 12 to 6 seconds, `length` 2, `bands` 16, `recorded` 1.
3. `docs/SOUND.md`, `web/sound-effects.json` (by the command, never by hand), `web/README.md` ("Sound"),
   `docs/TESTS.md`.

## Checks

- The page held to the Python on `out/clips/kelowna-winter-forest.webm`'s wind and on the test clip's room.
- Intensity 0 unchanged, repeatable, under the caps.
- No word survives: the grains are AU-08's lengths and the order is shuffled.
- A clip for the owner: dph-datura-17 at 1 over the forest clip (wind is the best carrier), counted and measured.
