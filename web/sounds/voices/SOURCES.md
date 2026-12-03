# Where the recorded voices come from

The four files here are cut from LibriVox readings on archive.org. Every LibriVox recording is in the public domain, and its reader
released it. Each item's metadata was read at `https://archive.org/metadata/<item>/metadata` on 2026-12-03, and each file was taken only
because its `licenseurl` there is CC0 or the public-domain mark. The readers are credited on each item's page, and are not named here.

`auditory-hallucination` uses these files when its `recorded` parameter is above 0. It cuts them into grains shorter than a word,
shuffles and reverses some of them, shifts their pitch, and makes some of them into whispers, so that no word is meant to survive
(`sensorium/sound/effects/auditory_hallucination.py`). Nobody here has checked by ear that none does.

| File | Item | File cut from | Licence, from the item's metadata | Who reads | Cut | Read on |
|---|---|---|---|---|---|---|
| `poe-alone.flac` | <https://archive.org/details/ravenandpoemspoe_pc_librivox> | `ravenandotherpoems_02_poe.mp3` (Poe, "Alone") | <http://creativecommons.org/publicdomain/zero/1.0/> | read by a LibriVox volunteer, credited on the item page; a male voice, median pitch 118 Hz | 38.0 to 68.0 s | 2026-12-03 |
| `lucretius-rerum-natura.flac` | <https://archive.org/details/rerum_natura_dm_librivox> | `rerum_01_lucretius_64kb.mp3` (Lucretius, "De Rerum Natura", book 1) | <http://creativecommons.org/publicdomain/mark/1.0/> | read by a LibriVox volunteer, credited on the item page; a low male voice, median pitch 93 Hz | 102.5 to 132.5 s | 2026-12-03 |
| `rossetti-dream-land.flac` | <https://archive.org/details/goblinmarket_etk_librivox> | `goblinmarket_03_rossetti_64kb.mp3` (Rossetti, "Dream-land") | <http://creativecommons.org/publicdomain/mark/1.0/> | read by a LibriVox volunteer, credited on the item page; a female voice, median pitch 182 Hz | 36.0 to 66.0 s | 2026-12-03 |
| `noyes-drake.flac` | <https://archive.org/details/drake_1212_librivox> | `drake_01_noyes_64kb.mp3` (Noyes, "Drake", prologue) | <http://creativecommons.org/publicdomain/mark/1.0/> | read by a LibriVox volunteer, credited on the item page; a female voice, median pitch 207 Hz | 342.0 to 372.0 s | 2026-12-03 |

Male, female and the pitches are measured, not stated by anyone: the median pitch is that of the voiced 40 ms frames of the first 90
seconds of each source file, found by autocorrelation, and the voice is called male or female from it alone.

## What was cut and changed

- **Cut.** Each file is the 30 seconds of its reading with the most speech: the most 20 ms frames within 25 dB of the reading's 95th
  percentile. The search starts 30 seconds in, past LibriVox's spoken preamble, and stops 15 seconds before the end. Of the
  Lucretius reading only its first 1,200,000 bytes, about 2.5 minutes, were fetched.
- **Made mono and resampled** to 24000 samples a second by `ffmpeg`'s default resampler.
- **Level.** Each was brought to a speech level of -24 dB of full scale, or lower where that would put its loudest 0.4 seconds over -21
  dB, by one gain over the whole file. Levels are the window level of `sensorium/sound/guard.py` (`window_levels`); the speech level is
  the root of the mean square of the windows within 20 dB of the loudest. At -24 dB the loudest windows were -17.7 to -18.8 dB, over or
  at the -18 dB ceiling that `tests/test_rules.py` holds these files to, so all four were held at -21 dB instead. Their speech levels
  are then -26.2 to -27.3 dB, and their largest samples -6.2 to -11.7 dB. The effect sets its own level against the clip it is added
  to, so a file's own level matters only for the ceiling.
- **Stored** as 16-bit FLAC at compression level 12. Nothing else was changed: no filter, no fade, no edit within the 30 seconds.
