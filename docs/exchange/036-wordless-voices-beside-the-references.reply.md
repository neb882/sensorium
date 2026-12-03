# Reply 036: wordless voices, made in code and cut from readings, beside the references' voices

**Answered:** 2026-12-03. **Input clip:** a 16.0-second 640 by 360 moving dim-hallway clip at 12 frames a second with clean stereo 48 kHz steady room-air ambience (`-28.0 dB` RMS, loudest 0.4 s window `-26.87 dB`, largest sample `-13.36 dB`), rendered at intensity `1.0` with `--seed 0` for both drafts. Nothing here says whether any render or reference resembles what a person hears, and no substance amounts are given.

---

## Flash counts and loudness lines

- **`docs/drafts/dph-datura-12.json` (`recorded 1`, cut from readings):**
  - *Flash count:* `the most flashes a quarter of any window makes in a second is 0.5, in the second from 0.25 s; the limit is 3; the most flashes any one block makes in a second is 0.5; the whole frame 0.0`.
  - *Render sound note:* `the sound of the input was changed by the profile (auditory-suppression, auditory-hallucination) and encoded as aac, 0.25 dB down because aac does not read back exactly as written.`
  - *Loudness check (`sensorium loudness`):* `largest sample 0.164849 (-15.66 dB)`, `loudest window of 0.4 s, all channels together: 0.035516 (-28.99 dB)`, `within the caps of the input (0.01 dB allowed for the rounding to 24 bits)`.
- **`docs/drafts/dph-datura-8.json` (`recorded 0`, made in code):**
  - *Flash count:* `the most flashes a quarter of any window makes in a second is 0.5, in the second from 0.17 s; the limit is 3; the most flashes any one block makes in a second is 0.5; the whole frame 0.0`.
  - *Render sound note:* `the sound of the input was changed by the profile (auditory-suppression, auditory-hallucination) and encoded as aac, 0.25 dB down because aac does not read back exactly as written.`
  - *Loudness check (`sensorium loudness`):* `largest sample 0.196971 (-14.11 dB)`, `loudest window of 0.4 s, all channels together: 0.036233 (-28.82 dB)`, `within the caps of the input (0.01 dB allowed for the rounding to 24 bits)`.

---

## 1. `dph-datura-12.json` transcript (does any word or part of a word come through?)

**None.** No recognizable English word comes through across the 16 seconds. Between `00:02` and `00:15`, overlapping phrases carry genuine human consonant bursts, sibilants, and clipped vowel snippets (fleeting syllable-like fragments such as muffled `"s-t"`, `"sh-v"`, `"b-a"`, `"m-n"`, `"k-o"`), sounding like scrambled or partially reversed muttering through a wall, with no intact word surviving the 60 to 150 ms cuts.

## 2. `dph-datura-8.json` transcript

**None.** No word or recognizable speech syllable comes through across the 16 seconds; the phrases (`00:00..00:06`, `00:08..00:15`) sound like soft formant-filtered vowel glides (`"wa-ah-ee-oh"`) and hushed band-pass noise puffs rather than spoken words.

## 3. Is anything harsh in either render?

**No.** Neither render contains a held high tone, an audible click, a sudden burst, or a single voice jumping loudly above the rest. Measured over 0.25 s windows, both tracks hold a smooth dynamic range (`meanRMS -33.1 dB`, window RMS `-35.1` to `-31.2 dB` for `dph-datura-12` and `-34.7` to `-31.2 dB` for `dph-datura-8`; peak `-15.7 dB` and `-14.1 dB`; maximum sample-to-sample jump `0.0089` and `0.0079`, all measured), and both stay well inside every loudness cap.

## 4. Which sounds nearer the references' voices, and why

**`dph-datura-12.json` (`recorded 1`) sounds clearly nearer the voices of videos 1, 4, 5, and 12** because its cut human readings carry natural consonant transients, breath texture, and real vocal timbres that read as distant people muttering behind a wall, whereas `dph-datura-8.json` reads as synthetic formant-swept buzzing and filtered noise.

## 5. Three differences an eagle-eyed listener hears first between `dph-datura-12` and the references' voices (most audible first)

1. **Dry, rapid-fire stitched cadence with no hollow room reverb tail.**
   - *Kind:* **Change to the effect** (`auditory-hallucination`).
   - *Difference:* Phrases in `dph-datura-12` chatter quickly in uniform `60..150 ms` snippets and drop cleanly back into dry room tone, whereas videos 4, 5, and 12 wash their whispers and mumbles in a dark hall/room reverb tail (`1.5..3 s` decay) with slower, drawn-out breathy tails. Adding a dark muffled reverb tail and allowing slightly longer stretched/reversed breath grains (`150..220 ms`) would close this gap.
2. **Too continuous and uniform in distance (`talk 0.5`, `voices 4`, `near 0.25`) instead of sparse eerie bursts alternating between close-ear whispers and distant murmurs.**
   - *Kind:* **Settings** (`talk 0.25..0.35`, `voices 2..3`, `spread 0.85..1.0`) plus **change to the effect** (wider per-phrase `near` spread).
   - *Difference:* Someone mutters almost continuously from `00:01` to `00:15` at one steady behind-the-wall distance, whereas videos 1, 5, and 12 build tension with quiet gaps broken by an occasional close-up whisper right next to one ear alongside fainter distant voices.
3. **Narrow mid-register vocal pitch range and slightly quiet level (`amount 0.25`) compared with the references' deep slow mumbles and breathy high whispers.**
   - *Kind:* **Settings** (`amount 0.35..0.45`, `whisper 0.55..0.65`) plus **change to the effect** (wider downward pitch-shift range on murmurs, `4..8` semitones down).
   - *Difference:* Videos 1, 4, and 12 contrast airy close whispers against deep, sluggish low-pitched mumbles/groans sitting more clearly over the room rumble, whereas `dph-datura-12`'s voices stay mostly in one mid-register mutter tucked gently into the room floor.
