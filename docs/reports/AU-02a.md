# AU-02a report: the sound guard and the path for changed sound

Branch `au-02a-sound-guard-and-render`, from `main` at 925514d. Order: `docs/work-orders/AU-02a-sound-guard-and-render.md`.

**No sound was played, written or sent to anyone.** This order reads no sound file and writes none. It makes no
picture, so it has no look check. No sound effect is built: the effects in its tests are stand-ins in
`tests/soundtools.py`.

## What was built

| File | What |
|---|---|
| `sensorium/sound/__init__.py` | `SoundContext`, `SoundEffect`, the sound effect list (`register_sound`, `unregister_sound`, `all_sound_effects`, `get_sound_effect`). Does not import `sensorium.profile`. |
| `sensorium/sound/effects/__init__.py` | The folder sound effects will live in. Holds only itself. |
| `sensorium/sound/guard.py` | The loudness guard: `caps`, `guard`, `Guarded`, `block_energies`, `channel_levels`, `window_levels`, the four constants. |
| `sensorium/sound/render.py` | `CONTROL`, `control_times`, `sound_values`, `changes_sound`, `render_sound`. |
| `sensorium/sound/synth.py` | `tone`, `sweep`, `clicks`, `noise`, `silence`, `SOUNDS`. |
| `sensorium/profile.py` | The optional `sound` list. One function (`_entries`) now serves both lists. A `noun` argument is threaded through `_param`, `_curve`, `_waves` and `_wave`. `Profile.sound` is its last field. |
| `sensorium/effects/effect_index.json`, `sensorium/effects/__init__.py` | The `auditory` list of six entries, `about` reworded, the first line of `effect_index`'s text. |
| `tests/soundtools.py`, `tests/test_sound_guard.py`, `tests/test_sound_render.py`, `tests/test_sound_effects.py`, `tests/golden/sound/test-sounds.json` | The tests and the hashes of the test sounds. |
| `docs/PROFILES.md`, `CLAUDE.md` | A "Sound" section; the layout line and three rows of the table. |

Commits: 7e71b6b (guard, list, test sounds, guard tests) and f204541 (loader, values, `render_sound`, other tests, documents). The report is in the third.

One addition the order does not state: `caps` counts a measured largest level or sample that is not finite as 0, so a
reference that holds `nan` or `inf` gets the quiet caps (the safe way). A test holds it
(`test_a_reference_that_is_not_a_number_falls_to_the_quiet_caps`). `render_sound` also refuses a sample rate that is
not a whole number of at least 1.

## Verified

| Check | Command | Last lines |
|---|---|---|
| Whole suite here | `uv run pytest` | `972 passed in 125.84s (0:02:05)`, none skipped |
| New tests alone | `uv run pytest tests/test_sound_guard.py tests/test_sound_render.py tests/test_sound_effects.py` | `246 passed in 2.14s` |
| The page | `npm ci && npm test` | `# tests 253`, `# pass 253`, `# fail 0`, `# skipped 0` |
| `web/` untouched | `git diff --stat origin/main -- web/` | prints nothing |
| Report is new, not ignored | `git status --short` before the commit | `?? docs/reports/AU-02a.md` |
| Every test of `main` passes unchanged | `uv run pytest` | 726 tests of `main` are inside the 972; no existing test file is changed |

## Measured against the order

| Figure | Order | Here |
|---|---|---|
| Caps, 8000 and 48000, 1 channel | 0.176777 / 0.176777 / 0.250000 | 0.176777 / 0.176777 / 0.25000000 |
| Caps, 8000 and 48000, 2 channels | 0.139754 / 0.176777 / 0.250000 | 0.139754 / 0.176777 / 0.25000000 |
| Caps, 44100, 1 channel | 0.176824 / 0.176824 / 0.24999994 | 0.176824 / 0.176824 / 0.24999994 |
| Caps, 44100, 2 channels | 0.139792 / 0.176824 / 0.24999994 | 0.139792 / 0.176824 / 0.24999994 |
| Worst stretch over `cap`, noise times 100 | 0.0032 dB | +0.0032 dB (nine kinds, three rates, one and two channels; every other kind at or under 0) |
| Largest proven bound | 0.072 dB | +0.0721 dB |
| Reference times 100, ratio mean and spread | 1.000000 and 0.99999993 at 44100; spread at most 1.1e-7 | 1.00000000 (8000, 48000), 0.99999993 (44100); spread 7.97e-16, 1.10e-07, 1.80e-16 |
| Guard alone, 60 s, 2 channels, 48000, times 10 | 0.25 s (noise itself: not given) | 0.14 s (noise 0.07 s) |
| `render_sound` 60 s, 2 channels | trial 217 MB, 4.4 copies (360 s: 1151 MB) | 0.2 s, 220 MB held, 5.0 copies of 44 MB |
| `render_sound` 360 s | the stop line is 2 GB | 1.1 s, 972 MB held, 3.7 copies of 264 MB |
| `uv run pytest` before and after | not given | 726 tests in 134.4 s on `main`; 972 in 125.8 s here (machine variance exceeds the difference; the new tests take about 2 s) |
| Three slowest new tests | | 0.22 s `test_changes_sound_and_render_sound_agree`, 0.04 s `test_a_strength_that_starts_late_leaves_the_sound_alone_below_it`, 0.04 s `test_it_makes_one_copy_of_the_sound_and_no_second_array_of_its_size` |

The 60 s memory figure counts the interpreter and NumPy (about 60 MB) in the process total, so its copy count is above the large clip's.

## Breaks

Each was made with `PYTHONDONTWRITEBYTECODE=1`, one at a time, the file restored after each (the tool checks the restored file is byte for byte as before). Every break failed a test. The first test to fail is named.

Guard (`sensorium/sound/guard.py`):

| Break | Failed |
|---|---|
| No cap on the level (level step skipped) | `test_it_holds_against_a_loud_sound[8000-1-times 100]` |
| No cap on one channel | `test_a_sound_moved_into_one_ear_is_turned_down[8000]` |
| No ceiling on a sample (peak step skipped) | `test_it_holds_against_a_loud_sound[8000-1-times 100]` |
| No clip after the peak gain | `test_it_holds_against_a_loud_sound[44100-1-clicks of 1e6]` |
| Not-a-number let through | `test_it_holds_against_a_loud_sound[8000-1-nan]` |
| Samples beyond 1e9 let through | `test_it_counts_what_it_silenced[8000]` |
| No hold after a peak | `test_a_spike_is_held_down_with_an_attack_a_hold_and_a_release[8000-1]` |
| A too-loud window not spread over its 80 blocks | `test_it_holds_against_a_loud_sound[8000-2-square]` |
| A flat cut in place of a gain line | `test_a_spike_is_held_down_with_an_attack_a_hold_and_a_release[8000-1]` |
| `RELATIVE` 1.5 | `test_the_decided_figures_are_those_of_the_order` |
| Level over 40 blocks | `test_the_decided_figures_are_those_of_the_order` |
| The quiet level ignored | `test_the_reference_sets_the_caps_and_a_quiet_one_gets_the_quiet_level` |
| The quiet peak ignored | same test |
| The channel cap taken as the level cap | `test_the_caps_are_the_loudest_the_reference_gets[8000-2]` |
| The single channel measured by mean in place of largest | `test_a_sound_moved_into_one_ear_is_turned_down[8000]` |
| A reference holding garbage gives no cap | `test_a_reference_that_is_not_a_number_falls_to_the_quiet_caps` |
| A second array of the squares | `test_it_makes_one_copy_of_the_sound_and_no_second_array_of_its_size` |

Path and loader (`render.py`, `profile.py`, `synth.py`, the index, the list):

| Break | Failed |
|---|---|
| The guard skipped in `render_sound` | `test_the_values_reach_an_effect_at_every_sample` first (`-x`); the guard-always test also covers it |
| The guard's reference is the changed sound | `test_the_guard_is_always_run_on_changed_sound[test-louder-tone-8000]` |
| A key that switches the guard off is allowed | `test_nothing_in_a_profile_switches_the_guard_off` |
| An unchanged sound comes back as a copy | `test_a_profile_without_sound_changes_no_sound` |
| `changes_sound` always true / always false | `test_a_profile_without_sound_changes_no_sound` / `test_the_values_reach_an_effect_at_every_sample` |
| The rise ignored | `test_the_values_reach_an_effect_at_every_sample` |
| A steady parameter read at the frame's intensity | same |
| Values at the wrong times | same |
| Control points 0.02 s apart | `test_control_points_are_a_hundredth_of_a_second_apart[0.001]` |
| The sound's stream without its marker | `test_a_seeded_effect_repeats_and_another_seed_gives_other_samples` |
| Every effect on the first place's stream | `test_a_second_entry_after_an_effect_does_not_change_what_it_adds` |
| The shape check removed | `test_an_effect_that_returns_another_shape_is_refused_by_name` |
| Intensity, rise or dtype check removed (three breaks) | `test_render_sound_refuses_what_render_refuses_and_what_is_not_a_sound` |
| `sound` becomes a needed key | an error in the first loader test (the profile no longer loads) |
| Sound entries looked up among picture effects | `test_the_values_reach_an_effect_at_every_sample` |
| The wrong noun for sound or for picture entries | `test_each_fault_in_either_list_has_the_same_message_with_its_own_place[10-sound]` and `[10-effects]` |
| A `sound` that is not a list passes | `test_the_loader_refuses_the_faults_of_the_sound_list_itself_with_these_words` |
| The `sound` list not kept | `test_the_values_reach_an_effect_at_every_sample` |
| Second channel of a test sound not halved; noise from another seed lane | `test_each_test_sound_has_the_length_the_largest_sample_and_the_channels_its_row_says[8000]`; `test_the_test_sounds_are_the_same_on_every_machine` |
| A tinnitus entry missing from the index | `test_the_effect_index_lists_exactly_the_six_auditory_entries` |
| `off` over every parameter, not strength ones | `test_changes_sound_and_render_sound_agree` |
| A sound effect named like a picture effect allowed | `test_no_effect_name_is_in_both_lists` |

Two of the first attempts did not break what they meant to (the text matched a docstring first); both were made again
on the code line and failed a test, as the table shows.

## Not verified

- The hashes in `tests/golden/sound/test-sounds.json` were written here and held on the CI runner (below); one runner is
  one other machine, not every machine.
- The 16-bit rounding of the hashes was not tried on a second machine; a `sweep` sample that falls within 1e-8 of a
  rounding boundary could move a hash, which is unlikely (about 1 in 1000 over the file).
- That the guard is enough for any listener is not claimed. The held-high-tone guard and the written-file margin are
  not built yet (AU-02b).

## Not built yet

Reading a file's sound, writing changed sound, the command line, a real sound effect (AU-03), a guard for held high
tones, sound in the page, sound worked in pieces.

## CI

Run 46793095361 on head f204541 (before this report was added): job `test` success, job `browser` success. The
hashes of `tests/golden/sound/test-sounds.json` held on the clean runner, so the test sounds are the same on that
machine as on this one. The run of the commit that adds this report is given in the hand-off message, since a report
cannot hold its own run.

## Round 2

A reviewer found one hole and three smaller things. `origin/main` (1ec78dd) was merged first, with no rebase.

| Point | What was done |
|---|---|
| 1. An effect that writes into its input raised its own caps | Found: `render_sound` worked the caps out inside `guard` after the effects had run, from the array the first effect was handed. Mended two ways. The caps are now worked out from the input before the first effect (`caps(samples, rate)` at the top of `render_sound`) and passed as `guard(result, rate, limits=...)`. `guard` takes `reference` or `limits`, exactly one, and a `ValueError` otherwise (also if `limits` is not a `Caps`). Each effect is handed a view that cannot be written into (every effect, not only the first, so a later effect cannot write into an earlier one's result either), and so are its `values`. A write raises a `ValueError` that names the effect. The caller's array keeps its flag. An effect that is off returns its read-only input and the guard copies it. `SoundEffect.apply`'s text and `render_sound`'s say so. |
| 2. The check on an effect's result | `_checked_result`: a result must be a NumPy array, float64, of exactly the shape of what the effect was given, or a `ValueError` names the effect. Cases tested: one sample too many, another channel count (fewer and more), a 1-D result, a reshaped result, a transposed one, a list, `None`, complex128, float32, int16. |
| 3. Both lists' problems in one message | The loader now collects both even when `effects` is not a list. For a profile with no `sound` key the message is the same to the letter as before (a test holds `"format is 3; this renderer reads format 1; effects must be a list"`, and `tests/test_profile.py` passes unchanged). |
| 4. Short windows | `guard.py`'s text says that below a sample rate of 400 a block is at least one sample, so the window is 80 samples and not 0.4 seconds. |

The second half of point 1's tests: the hole is reached by `monkeypatch`ing `sensorium.sound.render._hand_over` so that
the effect gets the caller's own writable array and really writes into it
(`test_the_output_is_held_to_the_true_inputs_caps_even_if_an_effect_could_write_into_it`, for `samples *= 100` and for a
write through a view). The result is then held to the caps of a clean copy of the input. The guard's two ways in are
also tested at the level of `guard(mutated, rate, limits=caps(clean))`.

### Broken to test (round 2, `PYTHONDONTWRITEBYTECODE=1`)

| What was broken | The test that failed |
|---|---|
| Caps worked out after the effects (`reference=samples` again) | `test_the_output_is_held_to_the_true_inputs_caps_even_if_an_effect_could_write_into_it` |
| The read-only view taken out | `test_an_effect_that_writes_into_its_input_is_refused_by_name_and_the_callers_array_is_unchanged[in_place]` |
| Values handed writable | `test_an_effect_that_writes_into_its_values_is_refused_by_name` |
| The error not naming the effect | the same test as the read-only view, `[in_place]` |
| Result checked for length only | `test_an_effect_whose_result_is_not_a_float64_array_of_the_same_shape_is_refused_by_name` (a channel-count case) |
| dtype of a result not checked | the same test (complex case) |
| A result that is not an array not refused | the same test (list case) |
| The guard takes both `reference` and `limits` | `test_the_guard_takes_caps_already_worked_out_and_exactly_one_of_the_two` |
| The guard does not copy | `test_an_effect_that_is_off_may_return_its_read_only_input_and_the_next_effect_and_the_guard_cope` |
| `effects` not a list raises early | `test_when_effects_is_not_a_list_the_problems_of_both_lists_are_still_listed` |

### Checks (round 2)

`uv run pytest`: `991 passed in 144.58s (0:02:24)`, none skipped; no hash moved (`tests/golden/` is not changed);
`git diff --stat origin/main -- web/` prints nothing. The branch diff and commit messages were scanned again for
personal details, model names and dose figures: none.
