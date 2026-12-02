# AU-02b report: changed sound in files and on the command line

Branch `au-02b-sound-files-and-command-line`, from `main` at dd5ef4b, with `origin/main` merged in once before the
final push (no rebase). Order: `docs/work-orders/AU-02b-sound-files-and-command-line.md`.

**No rendered sound was played or sent to anyone.** Every file the tests and measurements wrote stayed in a temporary
folder and was only decoded and measured by code. No sound effect is built: the effects in the tests are the
stand-ins of `tests/soundtools.py`, so no profile in the repository changes sound. This order makes no picture and no
sound for anyone to judge, so it has no look check.

## What was built

| File | What |
|---|---|
| `sensorium/io.py` | `SoundClip`, `read_sound`, `picture_samples`, `SOUND_CHANGED`, `LOSSY_MARGIN`, `write_video(..., sound_samples=, sample_rate=)`, `SoundWritten.changed`. The samples go to `ffmpeg` as a 24-bit WAV in a temporary folder, turned into whole numbers a chunk of 65536 rows at a time, so no second copy of the sound is made. |
| `sensorium/cli.py` | `render` changes sound through `render_sound` (so through the guard), `MAX_SOUND_SECONDS` = 360, the two refusals (status 2, before anything is decoded), the lines about the sound, `effects --sound` (with `--json`), the count of sound effects in `check`, and `sensorium loudness FILE --against INPUT`. |
| `tests/test_sound_files.py` (125 tests), `tests/soundtools.py` (added to only) | The tests of the order's "Done when". `soundtools` gained `ffmpeg`, `packet_hash` (a copy of the one in `tests/test_sound.py`, said so in its text), `streams`, `plain_decode`, `make_aac_clip` (a copy of `make_clip`), `written_24`, `Recorder` and the `recorder` fixture. |
| `docs/PROFILES.md`, `CLAUDE.md`, and the words in `sensorium/sound/render.py` and `sensorium/sound/guard.py` | The new section "Sound in files and on the command line", the commands, the row of the table of tests, and the lines that said reading and writing sound was not built yet. Nothing else in `sensorium/sound/` changed. |

Commits: 1b4d0aa (code: io, cli), 044fb00 (tests), 76c3edf (documents), e358b13 (merge of `origin/main`), then the one that adds this report.

Decisions the order left open, and what was done:

- `write_video` refuses `sound_samples` with no samples (`sound_samples holds no samples`), before anything is written. The order does not say; a WAV with no samples cannot be given to `ffmpeg`. The command never reaches it (step 3 carries the sound where no samples are kept).
- `sensorium loudness` cuts the input to the length of FILE's picture (`picture_samples` of FILE's frame count and rate, at the input's rate), as the render cuts it. A FILE with no picture is cut to the length of its own sound.
- The text `sensorium render` prints when the sound changed is two lines on standard output when the guard acted (the line of the table, then the guard's). The warning for samples that were not numbers is on standard error.
- `read_sound`'s array is the decoder's output viewed without a copy, so it cannot be written into (`flags.owndata` false). A late-starting stream is the one case where the array is copied (silence is put in front).

## Verified

| Check | Command | Last line |
|---|---|---|
| Everything, no test skipped | `uv run pytest` (after the merge of `origin/main`) | `1303 passed in 96.64s (0:01:36)` |
| New tests alone | `uv run pytest tests/test_sound_files.py` | `125 passed in 33.78s` (4 workers); `125 passed in 57.76s` on one (`-n 0`) |
| Every test that existed on `main` | the same full run | passed with no existing test file edited (`git diff --stat origin/main -- tests/` lists only `soundtools.py` and the new file) |
| The page's tests, which call `sensorium render` | `npm test` | `# tests 451`, `# pass 451`, `# fail 0`, `# skipped 0` |
| `web/` untouched | `git diff --stat origin/main -- web/` | prints nothing |
| Report is a new file | `git status --short` before its commit | `?? docs/reports/AU-02b.md` |
| Time | `uv run pytest` | 1303 tests in 96.6 s here, twice (the shared machine; `main` before was not run again here, so no before and after is claimed) |

Slowest new tests (`--durations`, one worker): 2.92 s `test_the_seed_and_the_rise_reach_the_sound`, 1.10 s
`test_the_guard_holds_in_lossy_files_with_no_allowance[test-square-.webm]`, 1.06 s
`test_loudness_passes_a_file_the_command_wrote_against_its_input[.webm]`.

### Each new test checked by breaking the code it covers

`PYTHONDONTWRITEBYTECODE=1`, one break at a time, `-x`, the file written back after each (script not committed). Each
break failed a test; the first one to fail is named. 41 breaks, 41 caught.

| Break | First failing test (`tests/test_sound_files.py::`) |
|---|---|
| No silence put in front of a late sound | `test_a_sound_that_starts_after_the_picture_keeps_its_place[0-0.5-72000-24000]` |
| The picture's start not taken off | the same test `[0.5-0.5-48000-0]` |
| `-ar 44100` in the decode | the same test `[0-0-48000-0]` |
| `LOSSY_MARGIN` 1.0 | `test_the_table_of_types_and_codecs` |
| The margin on `.mkv` too | `test_read_sound_gives_the_24_bit_numbers_that_were_written_exactly` |
| No hold to full scale | `test_the_samples_become_24_bit_whole_numbers_once_...[.mkv]` |
| Truncated and not rounded | `test_read_sound_gives_the_24_bit_numbers_...` |
| Full scale 8388608 | the same |
| The samples not cut to the picture | `test_samples_longer_than_the_picture_are_cut_and_shorter_ones_left_short` |
| No check for a sample that is not finite | `test_each_refusal_comes_before_anything_is_written` |
| `sound_from` and `sound_samples` both allowed | the same |
| No check of the rate, none of the dtype | the same (two breaks) |
| The temporary folder kept | `test_the_folder_the_samples_are_written_to_is_removed_whether_or_not_the_write_succeeds[False]` |
| `changed` not set | `test_each_type_writes_its_codec_and_a_lossy_one_reads_back_quieter_...[.mkv-tone...]` |
| `.webm` written as FLAC | `test_the_table_of_types_and_codecs` |
| `picture_samples` rounded up and one over | `test_picture_samples_is_the_formula` |
| A start that is not a number kept | `test_a_start_that_is_missing_or_not_a_number_counts_as_0` |
| The decoded array copied | `test_read_sound_gives_the_24_bit_numbers_...` |
| Three channels allowed | `test_three_channels_and_a_clip_over_the_limit_end_with_status_2_before_any_decoding` |
| No limit on seconds; the limit 720 | the same (two breaks) |
| The sound decoded whatever the profile | `test_sound_that_the_profile_leaves_alone_is_copied_packet_for_packet_and_never_decoded[0-curve0]` |
| `render_sound`'s last word ignored | `test_render_sound_has_the_last_word_on_whether_the_sound_changed` |
| The guard's line gone, or only above 6 dB | `test_a_sound_moved_into_one_ear_is_turned_down_by_3_dB` (two breaks) |
| The 0.25 dB sentence for `.mkv` as well | `test_a_changed_sound_goes_through_the_command_and_equals_render_sound_to_the_last_bit` |
| The warning for samples that are not numbers gone | `test_samples_that_are_not_numbers_are_written_as_silence_with_a_warning_that_counts_them` |
| The seed not passed to `render_sound` | `test_the_seed_and_the_rise_reach_the_sound` |
| The rise not passed | `test_render_sound_has_the_last_word_on_whether_the_sound_changed` |
| `loudness` does not cut the input | `test_loudness_cuts_the_input_to_the_length_of_the_files_picture` |
| `loudness` allows 1 dB, never fails, skips the channel | `test_loudness_ends_with_1_for_a_file_louder_than_its_input_and_says_by_how_much` (three breaks) |
| `loudness` fails on a sample over the ceiling | `test_loudness_does_not_fail_on_a_sample_over_the_ceiling_alone` |
| A `flicker` key in `effects --sound --json` | `test_effects_sound_lists_the_stand_ins_as_effects_lists_the_picture_effects` |
| `check` without the count | `test_check_counts_the_sound_effects_of_a_profile_that_has_some` |
| Sound effects in `effects --json` | `test_effects_and_effects_json_print_the_same_bytes_with_a_sound_effect_registered` |

Not broken: the guard itself (AU-02a's, and not touched here). Its place in the path is held by
`test_the_guard_holds_a_sound_turned_up_a_hundredfold_and_says_by_how_much`, `test_the_guard_holds_in_lossy_files_with_no_allowance`
and the 3 dB test, which compare the decoded file to the caps of the input; I did not break `render_sound` to see them
fail, since `sensorium/sound/` is not mine to change.

## Measured

**Memory at the limit.** 360 seconds of the `disc` frames (8640 at 24) with two-channel noise at 48000, through
`test-quieter` at intensity 1 to `.mkv` by `sensorium render` in a process of its own: status 0, 13.5 s, peak
975 MB (`ru_maxrss` of that process; the `ffmpeg` child processes are not in it). Under 2 GB, so `MAX_SOUND_SECONDS`
stays 360. Standing: measured once, here.

**Types and codecs.** 28 sounds (tone, sweep, clicks, noise at 44100 and 48000, one and two channels, and the guarded
results of `test-louder`, `test-square` and `test-left` from noise) written with `sound_samples` and decoded again, against
the samples handed in (before the margin). `.mov` is AAC as `.mp4` and was not measured separately.

| Type | Codec | Loses | Loudest 0.4 s, all channels | Loudest 0.4 s, one channel | Over the samples handed in | Largest decoded sample over the largest written |
|---|---|---|---|---|---|---|
| `.mkv` | FLAC 24 bits | no, exact in every test | exact | exact | never | none (exact) |
| `.mp4`, `.mov` | AAC 192k | yes | 0.179 to 1.451 dB under | 0.168 to 1.446 dB under | 0 of 28 | up to 2.18 times (noise, 44100, two channels: 0.544 against 0.250) |
| `.webm` | Opus 128k, 48000 | yes | 0.223 to 1.064 dB under | 0.223 to 1.064 dB under | 0 of 28 | up to 2.51 times (guarded `test-left`, 44100: 0.628 against 0.250) |

The planning trial measured 1.63 to 0.164 dB under for AAC and 1.07 to 0.184 for Opus. No file was over what was written, so
the order's stop line was not reached. The largest sample is not held in AAC or Opus and is not claimed to be: it came back
over the ceiling it was given (`sensorium loudness` says so and does not fail on it).

**`start_time` of a clip written with `sound_samples`**, one-second noise at 48000, two channels:

| Type | Picture | Sound |
|---|---|---|
| `.mkv` | 0.000000 | 0.000000 |
| `.mp4` | 0.000000 | 0.000000 |
| `.mov` | 0.000000 | 0.000000 |
| `.webm` | 0.000000 | -0.007000 |

`read_sound` counts a negative difference as no silence, so the Opus lead-in of 7 ms is not added back and not removed.

## The checks by hand

- `git diff --stat origin/main -- web/` printed nothing.
- `npm test`: `# tests 451`, `# pass 451`, `# fail 0`, `# skipped 0`. (The count on `main` after this branch's merge of `origin/main`.)
- Scan of `git diff origin/main...HEAD` and the commit messages for personal details, model names, dose figures, other artists' work and pictures of people: nothing found, apart from the two trailer lines the brief asks every commit to end with. `tests/test_rules.py` passed.

## Not verified

- That the `.webm` and `.mp4` margin holds on a machine other than this one and CI's (the order's "measured, once"). The tests hold the decoded files to the caps with no allowance, so a runner on which a file came back over would fail them.
- Rows measured only once on this machine: the memory figure and the table of dB under.
- The lead-in of an encoder in a late-starting stream is not allowed for (the order says so, and the text of `read_sound` says so).
- No listening, by design.

## Not built yet

A real sound effect (AU-03). A guard for held high tones. A largest sample that holds inside an AAC or Opus file. Sound
over 360 seconds, more than two channels, a changed frame rate, a folder as output, sound added to a silent video. Sound in
the page. The sound worked in pieces.

## CI

The run of the head commit is read after the push and given in the hand-off message, since a report cannot hold its own
run.

## Round 2

A reviewer on another model rendered 128 files through the command line and measured each: nothing came out louder than the
input's caps, the guard was on every path, nothing was left behind on a failure. It asked for tests that notice breaks and for
two things to be said. `origin/main` (641c96d, fifteen effects) was merged first, no rebase. All six points are in one commit
(`AU-02b round 2`), not one commit a point.

| Point | What was done |
|---|---|
| 1. The cut to the picture's span | `test_the_caps_come_from_the_sound_under_the_picture_and_not_from_what_goes_on_after_it`: a clip whose picture is half a second and whose sound goes on for two (quiet under the picture, five times louder after it), through `test-louder`; the decoded output is held to the caps of the first half second. The clip is made by muxing a short picture beside a longer sound, since `write_video` cuts sound to its picture. |
| 2. The guard's line | `test_the_guard_says_so_when_only_the_peak_step_turned_the_sound_down`: a new stand-in `Spike` in `tests/soundtools.py` (not in `STAND_INS`, which other tests walk) puts one full-scale sample in a quiet sound; `render_sound` is asked first and the test asserts its `level_gain` is 1.0 and `peak_gain` below 1, then that the line is printed with that peak gain in dB. |
| 3. `loudness` and the rate | The cut is tested with a 44100 input and a `.webm` file (48000), where the wrong rate keeps 0.044 s of loud sound and raises the caps by about 10 dB, and with a file that has no picture (sound only), written at 48000 against a 44100 input. |
| 4. Say what is not held | The line for `.mp4`, `.mov` and `.webm` now ends with: "In this type of file the level over 0.4 seconds is held to the input's, and the largest single sample is not (it can read back louder than the input's largest sample, though not over full scale). A .mkv file holds both." (`LOSSY_NOTE` in `cli.py`). The `.mkv` line is unchanged and a test holds that it does not carry the note. `render --help` carries the same sentence and says sound can be changed by the profile's `sound` list under the guard, and what is not built yet. `README.md` no longer says that carrying sound unchanged is all there is, or that changing it is not built; it says no sound effect is built, so no profile changes sound today. `docs/PROFILES.md` and `CLAUDE.md` say the same. |
| 5. `loudness` and streams | Every sound stream of FILE is measured (`io.read_sound(path, stream)` and `io.probe_sounds` are new, the first stream is still the default) and the command ends with 1 if any is over, naming the stream (`sound stream 1: the loudest window of the file is 11.82 dB over the cap` for a second stream at 3.9 times). A stream of more than two channels, in FILE (any stream) or as INPUT's first, ends with status 2 and `measuring sound with more than two channels is not built yet (PATH, sound stream N has C)`. |
| 6. Three small tests | The limit: a clip of exactly the limit (24 pictures at 24 a second, limit set to 1.0) is changed, one picture over (25) is refused; the order says "one sample over" and the check is by pictures, so one picture is the smallest step. `picture_samples` at 30000/1001 over 100000 pictures is 160,160,000 and a rate rounded to hundredths (29.97) gives another count, and the same at 24000/1001 over 50000 pictures. `read_sound` on an `.mp4` with a cover picture (an `attached_pic` stream) and sound, both at 0.5 s: half a second of silence goes in front and the cover is not taken for the clip's picture. |

### Broken to test (round 2, `PYTHONDONTWRITEBYTECODE=1`)

| What was broken | The test that failed (`tests/test_sound_files.py::`) |
|---|---|
| `cut = clip.samples` | `test_the_caps_come_from_the_sound_under_the_picture_and_not_from_what_goes_on_after_it` |
| the cut one picture too long | the same |
| `gain = result.level_gain` | `test_the_guard_says_so_when_only_the_peak_step_turned_the_sound_down` |
| `loudness` cuts at the file's rate | `test_loudness_cuts_the_input_at_the_inputs_own_rate_when_the_file_is_written_at_another` |
| the no-picture fallback not converted to the input's rate | `test_loudness_cuts_the_input_to_the_length_of_the_files_sound_when_the_file_has_no_picture` |
| the lossy note gone from the line | `test_a_lossy_type_is_told_that_the_largest_sample_is_not_held_and_mkv_is_not[.mov-aac]` |
| the note gone from `--help` | `test_render_help_says_what_is_not_held_in_a_lossy_file_and_that_sound_can_change` |
| `loudness` measures the first stream only | `test_loudness_measures_every_sound_stream_of_the_file` |
| the channel check gone; the check kept to the first stream of FILE | `test_loudness_refuses_a_sound_stream_of_more_than_two_channels_with_status_2[3]` (two breaks) |
| the limit `>` as `>=` | `test_the_length_limit_is_not_over_at_the_limit_and_is_over_one_picture_past_it` |
| the frame rate rounded to hundredths | `test_picture_samples_uses_the_exact_frame_rate_and_not_one_rounded_to_hundredths` |
| a cover picture counted as the clip's picture | `test_read_sound_on_a_file_with_a_cover_picture_beside_its_sound` |
| the stream number ignored in the decode | `test_read_sound_reads_each_sound_stream_with_its_own_number` |
| the README's old sentence put back | `test_the_readme_no_longer_says_changing_sound_is_not_built` |

### Checks (round 2)

| Check | Command | Last line |
|---|---|---|
| Whole suite, none skipped | `uv run pytest` | `1428 passed in 145.97s (0:02:25)` |
| New tests | `uv run pytest tests/test_sound_files.py` | 141 passed |
| The page | `npm test` | `# tests 451`, `# pass 451`, `# fail 0`, `# skipped 0` |

The figures the reviewer gives for the largest decoded sample over the input's largest (5.9 dB and 8.0 dB) are within the
2.18 and 2.51 times (6.8 dB and 8.0 dB) measured above in round 1; the line says "can read back louder" without a figure.
No rendered sound was played or sent to anyone in this round either.
