"""Auditory hallucination's voices (AU-05): `sensorium/sound/effects/auditory_hallucination.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, and check that it is repeatable, that
two sample rates give the same voices, how loud the voices are against the clip's own sound and over silence, that no
band above 2 kHz holds a tone, the rules that are meant to keep a word from surviving the grains of a reading, and then
the drafts `docs/drafts/deliriants-8.json` and `-12.json` under the loudness guard. Every phrase is cut from the
readings: since AU-18 (2026-12-04) no voice is made in code, and a profile that names `recorded`, the parameter that
chose between the two, is refused. **Nobody listens to anything here**, and nothing here says the voices sound like
anything.

The tests of `tests/test_sound_effects.py` find the effect by itself (unchanged at its defaults, repeatable, finite,
writes into nothing).

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Repeatable, and another
seed gives other voices; the effect takes exactly one number from the renderer's stream (proven by a break); 44100 and
48000 give the same voices: silent and speaking windows of 0.1 seconds match and their levels differ by a median under
0.6 dB and a 95th percentile under 2 dB. `docs/drafts/deliriants-8.json` lists it after the muffling with the order's
values and gives the input, the same object, at intensity 0 (proven by a break; AU-18 again: the `off` check taken out
fails it and the draft-12 test). AU-18: the seed taken from an unseeded generator fails the repeatable, two-rates,
default-of-`vary` and every-phrase tests.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import ProfileError, load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_hallucination as module
from sensorium.sound.guard import QUIET_LEVEL, caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-hallucination")
DRAFT = ROOT / "docs/drafts/deliriants-8.json"


def make(samples, rate, /, seed=0, **given):
    """The effect's result with each parameter at its default, or at the number (or array) given."""

    def full(value):
        return np.broadcast_to(np.asarray(value, dtype=np.float64), (len(samples),)).copy()

    values = {p.name: full(given.get(p.name, p.default)) for p in EFFECT.params}
    return EFFECT(SoundContext(rate, samples.shape[1], np.random.default_rng(seed))).apply(samples, values)


def levels(y, rate, seconds=0.1):
    """The level of each window of `seconds`, all channels together."""
    w = round(seconds * rate)
    n = len(y) // w
    return np.sqrt((y[: n * w] ** 2).mean(axis=1).reshape(n, w).mean(axis=1))


def speaking_level(voices, rate):
    """The level of the voices over the windows of 0.1 seconds in which somebody speaks."""
    each = levels(voices, rate)
    speaking = each > 1e-12
    assert speaking.sum() >= 20, "too little speech to measure"
    return math.sqrt(float(np.mean(each[speaking] ** 2)))


def db(x):
    return 20.0 * math.log10(x)


# --- repeatable, and the same voices at two rates -------------------------------------------------------------------


def test_it_is_repeatable_and_the_seed_sets_the_voices():
    x = sounds.noise(48000, 8.0, 0.1, channels=2)
    one = make(x, 48000, seed=4, amount=0.5, talk=0.8)
    two = make(x, 48000, seed=4, amount=0.5, talk=0.8)
    other = make(x, 48000, seed=5, amount=0.5, talk=0.8)
    assert np.array_equal(one, two)
    assert not np.array_equal(one, other)
    assert not np.array_equal(one, x)


@pytest.mark.parametrize("given", [{}, {"whisper": 0.0, "talk": 1.0, "near": 1.0}], ids=["defaults", "murmurs, near"])
def test_44100_and_48000_give_the_same_voices(given):
    """Phrases and grains are drawn in seconds and made at the readings' own rate, then read at each clip's rate, so the
    levels over windows of 0.1 seconds agree and the samples do not."""
    a = levels(make(sounds.silence(44100, 20.0, 2), 44100, seed=1, amount=1.0, **given), 44100)
    b = levels(make(sounds.silence(48000, 20.0, 2), 48000, seed=1, amount=1.0, **given), 48000)
    quiet_a, quiet_b = a < 1e-12, b < 1e-12
    assert np.array_equal(quiet_a, quiet_b), "the voices speak at different times"
    both = ~quiet_a
    assert both.sum() >= 50
    apart = np.abs(20.0 * np.log10(a[both] / b[both]))
    assert np.median(apart) < 0.6
    assert np.percentile(apart, 95) < 2.0


# --- how loud ---------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", [44100, 48000])
def test_over_steady_noise_at_amount_0_2_the_voices_are_12_to_16_db_under_it(rate):
    x = sounds.noise(rate, 20.0, 0.25, channels=2, seed=3)
    voices = make(x, rate, seed=2, amount=0.2) - x
    under = db(window_levels(x, rate).max()) - db(speaking_level(voices, rate))
    assert 12.0 <= under <= 16.0, under


def test_the_voices_follow_the_clips_level_over_the_seconds_before():
    """Quiet noise (above the quiet level) for 10 seconds and noise 20 dB louder for 10 more: the voices are about 14 dB
    under each, a few seconds after the change."""
    rate = 44100
    x = np.concatenate([sounds.noise(rate, 10.0, 0.06, 2, seed=1), sounds.noise(rate, 10.0, 0.6, 2, seed=2)])
    voices = make(x, rate, seed=3, amount=0.2, talk=1.0) - x
    first, second = voices[3 * rate : 10 * rate], voices[14 * rate : 20 * rate]
    assert 12.0 <= db(np.sqrt(np.mean(x[: 10 * rate] ** 2))) - db(speaking_level(first, rate)) <= 16.0
    assert 12.0 <= db(np.sqrt(np.mean(x[10 * rate :] ** 2))) - db(speaking_level(second, rate)) <= 16.0


@pytest.mark.parametrize("rate", [44100, 48000])
def test_over_silence_the_output_is_at_or_under_the_guards_quiet_level(rate):
    silence = sounds.silence(rate, 20.0, 2)
    alone = make(silence, rate, seed=0, amount=1.0)
    # Before the guard the voices are at the quiet level while somebody speaks.
    assert abs(db(speaking_level(alone, rate)) - db(QUIET_LEVEL)) < 1.0
    # Through the guard no window of 0.4 seconds, of both channels or of one, is above it.
    result = render_sound(silence, rate, profile(amount=1.0), 1.0, seed=0)
    assert result.samples is not silence and result.cap == QUIET_LEVEL
    assert window_levels(result.samples, rate).max() <= QUIET_LEVEL * (1 + 1e-9)
    assert channel_levels(result.samples, rate).max() <= result.channel_cap * (1 + 1e-9)
    assert np.abs(result.samples).max() <= result.ceiling
    # The voices are at the quiet level over a phrase, and louder over its loudest 0.4 seconds: the guard turns those
    # down, by about 6 dB at most here.
    assert result.level_gain > 0.4


# --- no held tone -----------------------------------------------------------------------------------------------------


def held_bands(y, rate, frame=0.1, hop=0.05):
    """For each third-octave band from 2 kHz up, the longest time (in seconds) it holds more than 3 dB over both of
    its neighbours, over frames of `frame` seconds every `hop` seconds in which there is sound."""
    x = y.mean(axis=1)
    w, step = round(frame * rate), round(hop * rate)
    window = np.hanning(w)
    starts = np.arange(0, len(x) - w, step)
    power = np.abs(np.fft.rfft(np.stack([x[s : s + w] * window for s in starts]), axis=1)) ** 2
    f = np.fft.rfftfreq(w, 1.0 / rate)
    centres = 1000.0 * 2.0 ** (np.arange(2, 14) / 3.0)
    centres = centres[centres * 2 ** (1 / 6) < rate / 2]
    bands = np.stack([power[:, (f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].sum(axis=1) for c in centres], axis=1)
    sounding = bands.sum(axis=1) > 1e-6 * bands.sum(axis=1).max()
    level = 10.0 * np.log10(np.maximum(bands, 1e-30))
    longest = {}
    for b in range(1, len(centres)):
        if centres[b] < 1990.0:
            continue
        neighbours = [level[:, b - 1]] + ([level[:, b + 1]] if b + 1 < len(centres) else [])
        over = (level[:, b] - np.max(neighbours, axis=0) > 3.0) & sounding
        run = best = 0
        for frame_over in over:
            run = run + 1 if frame_over else 0
            best = max(best, run)
        longest[round(centres[b])] = best * hop + (frame - hop if best else 0.0)
    return longest


def test_the_measure_finds_a_held_tone():
    rate = 48000
    held = sounds.noise(rate, 3.0, 0.1, 2) + sounds.tone(rate, 3.0, 3000.0, 0.1, 2)
    assert held_bands(held, rate)[3175] > 2.5
    assert max(held_bands(sounds.noise(rate, 3.0, 0.1, 2), rate).values()) < 0.6


@pytest.mark.parametrize("given", [{}, {"whisper": 0.0, "talk": 1.0}], ids=["defaults", "all murmur, always"])
def test_no_band_above_2_khz_holds_over_its_neighbours_for_more_than_0_6_seconds(given):
    rate = 48000
    voices = make(sounds.silence(rate, 30.0, 2), rate, seed=0, amount=1.0, voices=6.0, **given)
    longest = held_bands(voices, rate)
    assert max(longest.values()) <= 0.6, longest


# --- the recurrences the page will repeat ---------------------------------------------------------------------------


def looped(x, poles, size):
    """`z[n] = p[b] * z[n-1] + x[n]`, one sample at a time, as a loop in JavaScript would work it."""
    z, out = 0.0, []
    for n, value in enumerate(x.tolist()):
        z = poles[n // size] * z + value
        out.append(z)
    return np.array(out)


@pytest.mark.parametrize("rate", [8000, 44100, 48000])
def test_the_closed_form_gives_the_loops_numbers(rate):
    x = sounds.noise(rate, 0.3, 0.5)[:, 0]
    size = rate // 200
    blocks = -(-len(x) // size)
    centres = 300.0 + 3000.0 * (np.arange(blocks) % 7) / 7.0
    for width in (80.0, 350.0, 3000.0):
        poles = np.exp(-math.pi * width / rate) * np.exp(2j * math.pi * centres / rate)
        assert np.max(np.abs(module.recur(x, poles, size) - looped(x, poles.tolist(), size))) < 1e-9
    # The wall: two averaging steps.
    for corner in (500.0, 8000.0):
        a, s1, s2, steps = 1 - math.exp(-2 * math.pi * corner / rate), 0.0, 0.0, []
        for value in x.tolist():
            s1 += a * (value - s1)
            s2 += a * (s1 - s2)
            steps.append(s2)
        assert np.max(np.abs(module.wall(x, corner, rate) - steps)) < 1e-9


def test_it_takes_one_number_from_the_renderers_stream_and_nothing_more():
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    values = {p.name: np.full(len(x), 1.0 if p.name == "amount" else p.default) for p in EFFECT.params}
    given = np.random.default_rng(7)
    EFFECT(SoundContext(48000, 2, given)).apply(x, values)
    once = np.random.default_rng(7)
    once.integers(0, 2**32)
    assert given.bit_generator.state == once.bit_generator.state


# --- under the guard, and the draft ---------------------------------------------------------------------------------


def profile(**params):
    return parse_profile(
        {
            "format": 1,
            "name": "voices",
            "class": "test",
            "about": "x",
            "effects": [],
            "sound": [
                {
                    "effect": "auditory-hallucination",
                    "standing": "guessed",
                    "source": "x",
                    "params": {name: [[0, 0], [1, value]] if name == "amount" else [[0, value], [1, value]] for name, value in params.items()},
                }
            ],
        }
    )


@pytest.mark.parametrize("rate", [44100, 48000])
def test_the_guard_runs_after_it(rate):
    """At `amount` 1 the voices make the clip louder than its own loudest, and the guard turns it down to the caps."""
    x = sounds.noise(rate, 12.0, 0.25, channels=2)
    limits = caps(x, rate)
    alone = make(x, rate, seed=0, amount=1.0, talk=1.0)
    assert window_levels(alone, rate).max() > limits.cap * 1.05
    result = render_sound(x, rate, profile(amount=1.0, talk=1.0), 1.0, seed=0)
    assert result.level_gain < 0.95
    assert window_levels(result.samples, rate).max() <= limits.cap * (1 + 1e-9)
    assert channel_levels(result.samples, rate).max() <= limits.channel_cap * (1 + 1e-9)
    assert np.abs(result.samples).max() <= limits.ceiling


def test_the_draft_adds_voices_after_the_muffling_and_gives_the_input_at_intensity_0():
    draft = load_profile(DRAFT)
    assert [use.effect.name for use in draft.sound] == ["auditory-suppression", "auditory-hallucination"]
    voices = draft.sound[1]
    assert voices.values(1.0) == {"amount": 0.25, "voices": 4.0, "whisper": 0.6, "talk": 0.5, "near": 0.25, "spread": 0.7, "vary": 0.0, "deep": 5.0}
    assert voices.values(0.3)["amount"] == 0.0
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    assert render_sound(x, 48000, draft, 0.0, seed=0).samples is x
    assert np.array_equal(make(x, 48000, amount=0.0), x) and make(x, 48000, amount=0.0) is x


# --- the voices are cut from the readings (AU-08, AU-18) -------------------------------------------------------------
#
# Nobody here can tell by ear whether a word survives the grains. These tests hold the rules that are meant to keep
# words from surviving: no grain longer than 150 ms of the recording, no two grains in a row within 1 second of each
# other in it, a third of them backwards, and the pitch moved.

DRAFT_12 = ROOT / "docs/drafts/deliriants-12.json"


@pytest.mark.parametrize("effect", ["auditory-hallucination", "auditory-misinterpretation"])
def test_a_profile_that_names_recorded_is_refused_as_any_unknown_parameter_is(effect):
    """`recorded` chose between phrases cut from the readings and phrases made in code until AU-18 (2026-12-04). It is
    gone, and a profile that names it, at any value, is refused with the words an unknown parameter gets."""
    for value in ([[0, 1], [1, 1]], [[0, 0], [1, 0]]):
        for name in ("recorded", "unheard-of"):
            raw = {
                "format": 1,
                "name": "named",
                "class": "test",
                "about": "x",
                "effects": [],
                "sound": [{"effect": effect, "standing": "guessed", "source": "x", "params": {"amount": [[0, 0], [1, 1]], name: value}}],
            }
            with pytest.raises(ProfileError, match=f"no parameter named '{name}'"):
                parse_profile(raw)
    assert "recorded" not in {p.name for p in get_sound_effect(effect).params}


def test_every_phrase_is_cut_from_the_readings(monkeypatch):
    """Every phrase the schedule gives is made by `recorded_sound`, and no other function makes a phrase."""
    made = []
    original = module.recorded_sound

    def spy(phrase, voices, seed, rate):
        made.append(phrase)
        return original(phrase, voices, seed, rate)

    monkeypatch.setattr(module, "recorded_sound", spy)
    x = sounds.noise(48000, 8.0, 0.1, channels=2)
    make(x, 48000, seed=4, amount=0.5, talk=0.8)
    seed = int(np.random.default_rng(4).integers(0, 2**32))
    planned = module.schedule(seed, 8.0, lambda name, t: {"amount": 0.5, "talk": 0.8}.get(name, {p.name: p.default for p in EFFECT.params}[name]))
    assert made == planned and len(made) >= 4
    assert not hasattr(module, "phrase_sound"), "the code that made a voice from numbers is gone"


def all_on(name, t):
    return {"voices": 6, "talk": 1.0, "whisper": 0.5, "near": 0.3, "spread": 0.7, "vary": 0.0, "deep": 5.0}[name]


def recorded_grains(seeds=range(12), seconds=30.0):
    """Every grain of every recorded phrase, by phrase, for six voices that talk all the time."""
    for seed in seeds:
        voices = module.traits(seed)
        for phrase in module.schedule(seed, seconds, all_on):
            recording = module.recordings()[module.recording_for(phrase.voice, voices)]
            yield seed, phrase, voices, recording, module.grains(phrase, voices[phrase.voice], seed, recording)


def test_no_grain_is_longer_than_150_ms_or_shorter_than_60_ms_of_the_recording():
    count = 0
    for _, phrase, _, recording, grains in recorded_grains():
        for grain in grains:
            assert 0.06 * module.FILE_RATE <= grain.length <= 0.15 * module.FILE_RATE, (phrase, grain)
            assert 0 <= grain.start and grain.start + grain.length <= len(recording.samples)
            count += 1
    assert count > 1000


def test_no_two_grains_in_a_row_are_within_1_second_of_each_other_in_the_recording():
    pairs = 0
    for _, phrase, _, _, grains in recorded_grains():
        for before, after in zip(grains, grains[1:]):
            assert abs(after.start - before.start) >= module.FILE_RATE, (phrase, before, after)
            pairs += 1
    assert pairs > 1000


def test_a_third_of_a_whispers_grains_and_half_of_a_murmurs_are_backwards_and_they_fill_the_phrase():
    backwards = {True: 0, False: 0}
    total = {True: 0, False: 0}
    fade = round(module.FADE * module.FILE_RATE)
    for _, phrase, _, _, grains in recorded_grains():
        backwards[phrase.whisper] += sum(grain.backwards for grain in grains)
        total[phrase.whisper] += len(grains)
        assert grains[0].at == 0
        for before, after in zip(grains, grains[1:]):
            assert after.at == before.at + before.size - fade
        assert grains[-1].at + grains[-1].size - fade >= round(sum(phrase.lengths) * module.FILE_RATE)
    assert total[True] > 1000 and total[False] > 1000
    assert 0.29 < backwards[True] / total[True] < 0.38
    assert 0.45 < backwards[False] / total[False] < 0.55


def test_the_cuts_are_not_drawn_to_the_quiet_between_words():
    """Where the grains start and end, the recording is as loud as it is at places drawn at random: cuts made at the
    quietest moments (as the first version made them) would fall mostly between words, and leave words whole."""
    rate = module.FILE_RATE
    reach = round(0.005 * rate)
    louder, cuts, measured = [], 0, {}
    for _, _, _, recording, grains in recorded_grains():
        if recording.name not in measured:
            x = recording.samples
            total = np.concatenate([[0.0], np.cumsum(x * x)])
            near = np.arange(len(x))
            energy = total[np.minimum(near + reach, len(x))] - total[np.maximum(near - reach, 0)]
            measured[recording.name] = energy, np.percentile(energy, 25)
        energy, quietest = measured[recording.name]
        for grain in grains:
            for place in (grain.start, grain.start + grain.length):
                louder.append(energy[place] > quietest)
                cuts += 1
    # A quarter of all places are in the quietest quarter; the cuts are no more often there than chance allows.
    assert cuts > 2000
    assert np.mean(louder) > 0.7


def test_each_phrase_moves_in_pitch_by_up_to_3_semitones_and_a_deep_murmur_by_up_to_5_down():
    deep = other = 0
    for seed, phrase, voices, _, grains in recorded_grains(range(30)):
        voice = voices[phrase.voice]
        shift = module.semitones(phrase, voice, seed)
        if not phrase.whisper and voice.pitch < 120.0:
            assert -5.0 <= shift <= 0.0
            deep += 1
        else:
            assert -3.0 <= shift <= 3.0
            other += 1
        f = 2.0 ** (shift / 12.0)
        assert all(abs(grain.size - grain.length / f) <= 1 for grain in grains)
    assert deep > 10 and other > 100


def test_the_first_four_voices_speak_from_four_readers_the_lowest_from_the_lowest():
    for seed in range(20):
        voices = module.traits(seed)
        readers = [module.recording_for(k, voices) for k in range(4)]
        assert sorted(readers) == [0, 1, 2, 3]
        lowest = min(range(4), key=lambda k: voices[k].pitch)
        assert readers[lowest] == 0


def test_the_whisper_keeps_the_shape_of_the_sound_and_loses_its_pitch():
    """A vowel-like sound at 150 Hz: after the whisper its level in third-octave bands from 500 Hz to 5 kHz follows the
    input's, and it no longer repeats every pitch period. (The bands start at 500 Hz, where each holds a harmonic.)"""
    rate = module.FILE_RATE
    t = np.arange(2 * rate) / rate
    pitch = 150.0
    harmonics = np.arange(1, int(6000 // pitch))
    # Two formants, at 700 and 1800 Hz, on harmonics falling by 1 / h.
    peaks = 1.0 / (1.0 + ((harmonics * pitch - 700.0) / 120.0) ** 2) + 0.5 / (1.0 + ((harmonics * pitch - 1800.0) / 150.0) ** 2)
    sizes = (peaks + 0.01) / harmonics
    vowel = np.sum(sizes[:, None] * np.sin(2 * np.pi * pitch * harmonics[:, None] * t), axis=0)
    phrase = module.Phrase(voice=0, number=0, start=0.0, lengths=(2.0,), whisper=True, corner=8000.0, side=0.0)
    whispered = module.whisper(vowel, phrase, seed=0)
    part = slice(rate // 4, 7 * rate // 4)

    def bands(x):
        power = np.abs(np.fft.rfft(x[part] * np.hanning(len(x[part])))) ** 2
        f = np.fft.rfftfreq(len(x[part]), 1.0 / rate)
        centres = 500.0 * 2.0 ** (np.arange(11) / 3.0)
        return np.array([10 * np.log10(power[(f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].sum()) for c in centres])

    assert np.corrcoef(bands(vowel), bands(whispered))[0, 1] > 0.9

    def repeats(x):
        x = x[part] - x[part].mean()
        lag = round(rate / pitch)
        return float(np.dot(x[:-lag], x[lag:]) / np.dot(x, x))

    assert repeats(vowel) > 0.9
    assert abs(repeats(whispered)) < 0.3


def test_the_voices_over_a_quiet_room_are_held_to_its_caps():
    """A quiet room as AU-05's listening clip has it: soft noise under a running average of 0.5 ms."""
    rate = 48000
    hiss = sounds.noise(rate, 20.0, 0.06, channels=2, seed=1)
    width = round(0.0005 * rate)
    room = np.stack([np.convolve(hiss[:, c], np.ones(width) / width, mode="same") for c in range(2)], axis=1)
    limits = caps(room, rate)
    alone = make(room, rate, seed=0, amount=1.0, talk=1.0)
    assert window_levels(alone, rate).max() > limits.cap * 1.05, "the voices alone pass the cap, so the guard has work"
    result = render_sound(room, rate, profile(amount=1.0, talk=1.0), 1.0, seed=0)
    assert window_levels(result.samples, rate).max() <= limits.cap * (1 + 1e-9)
    assert channel_levels(result.samples, rate).max() <= limits.channel_cap * (1 + 1e-9)
    assert np.abs(result.samples).max() <= limits.ceiling


def test_draft_12_gives_its_voices_and_the_input_at_intensity_0():
    draft = load_profile(DRAFT_12)
    assert [use.effect.name for use in draft.sound] == ["auditory-suppression", "auditory-hallucination"]
    voices = draft.sound[1]
    assert voices.values(1.0) == {"amount": 0.25, "voices": 4.0, "whisper": 0.6, "talk": 0.5, "near": 0.25, "spread": 0.7, "vary": 0.0, "deep": 5.0}
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    assert render_sound(x, 48000, draft, 0.0, seed=0).samples is x
    assert make(x, 48000, amount=0.0) is x


# --- nearer and farther, and deeper (AU-12) ----------------------------------------------------------------------------


def with_values(**given):
    """A `read(name, t)` with the all-on values of `all_on`, and those given."""
    return lambda name, t: given.get(name, all_on(name, t))


def corners(vary, seeds=range(6)):
    """Each phrase's corner (Hz) for six voices that talk all the time, with the voice's own `near` and its phrases'."""
    out = []
    for seed in seeds:
        voices = module.traits(seed)
        for phrase in module.schedule(seed, 30.0, with_values(vary=vary)):
            own = float(np.clip(0.3 + voices[phrase.voice].nearer, 0.0, 1.0))
            out.append((phrase, 500.0 * 16.0**own))
    return out


def test_vary_0_keeps_each_voices_distance_and_vary_0_4_moves_it_from_phrase_to_phrase():
    for phrase, own in corners(0.0):
        assert phrase.corner == own
    moved = corners(0.4)
    # Each phrase's nearness is the voice's own within vary: its corner is 500 * 16 ** near, and near moves by up to 0.4.
    for phrase, own in moved:
        assert abs(math.log(phrase.corner / 500.0, 16.0) - math.log(own / 500.0, 16.0)) <= 0.4 + 1e-9
        assert 500.0 - 1e-9 <= phrase.corner <= 8000.0 + 1e-9
    near = np.array([math.log(phrase.corner / 500.0, 16.0) - math.log(own / 500.0, 16.0) for phrase, own in moved])
    # One phrase can be at the ear and the next through the wall: the draws spread over the range both ways.
    assert near.max() > 0.3 and near.min() < -0.3 and near.std() > 0.15
    # Phrase to phrase: one voice's phrases do not all share a corner.
    first = [phrase.corner for phrase, _ in moved if phrase.voice == 0 and phrase.number < 6]
    assert len(set(first)) > 3


def test_vary_draws_on_a_stream_of_its_own_so_nothing_else_of_the_schedule_moves():
    for seed in range(4):
        plain = module.schedule(seed, 30.0, with_values(vary=0.0))
        moved = module.schedule(seed, 30.0, with_values(vary=0.4))
        assert [(p.voice, p.number, p.start, p.lengths, p.whisper, p.side) for p in plain] == [
            (p.voice, p.number, p.start, p.lengths, p.whisper, p.side) for p in moved
        ]


def test_the_default_of_vary_is_0_so_a_voice_made_before_is_unchanged():
    assert {p.name: p.default for p in EFFECT.params}["vary"] == 0.0
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    assert np.array_equal(make(x, 48000, seed=2, amount=0.5, talk=0.8), make(x, 48000, seed=2, amount=0.5, talk=0.8, vary=0.0))
    assert not np.array_equal(make(x, 48000, seed=2, amount=0.5, talk=0.8), make(x, 48000, seed=2, amount=0.5, talk=0.8, vary=0.4))


def test_deep_sets_how_far_down_a_deep_murmurs_phrase_may_be_moved():
    reached = {}
    for deep in (5.0, 8.0, 12.0):
        shifts = []
        for seed in range(30):
            voices = module.traits(seed)
            for phrase in module.schedule(seed, 30.0, with_values(deep=deep)):
                voice = voices[phrase.voice]
                shift = module.semitones(phrase, voice, seed)
                if not phrase.whisper and voice.pitch < 120.0:
                    assert -deep <= shift <= 0.0
                    shifts.append(shift)
                else:
                    assert -3.0 <= shift <= 3.0
        reached[deep] = min(shifts)
    # A larger `deep` is drawn from a wider range: the same draw, scaled.
    assert reached[5.0] > -5.0 and reached[5.0] < -4.0
    assert reached[8.0] < -7.0 and reached[12.0] < -11.0
    x = sounds.noise(48000, 8.0, 0.1, channels=2)
    assert not np.array_equal(make(x, 48000, seed=4, amount=0.5, talk=0.8, deep=5.0), make(x, 48000, seed=4, amount=0.5, talk=0.8, deep=8.0))


def test_draft_14_sets_vary_and_deep_and_nothing_else_of_draft_13s_voices():
    one, two = load_profile(ROOT / "docs/drafts/deliriants-13.json"), load_profile(ROOT / "docs/drafts/deliriants-14.json")
    before, after = one.sound[1].values(1.0), two.sound[1].values(1.0)
    assert (after["vary"], after["deep"]) == (0.4, 7.0)
    assert {k: v for k, v in after.items() if k not in ("vary", "deep")} == {k: v for k, v in before.items() if k not in ("vary", "deep")}
    assert two.sound[1].values(0.5) == one.sound[1].values(0.5) | {"vary": 0.4, "deep": 7.0}


# --- the voices keep their level when the profile muffles the room first (AU-19) -------------------------------------


def ducked_then_voices(**params):
    """A profile of `auditory-suppression` (`quieting` 0.8 at intensity 1, 14 dB) and then the voices with `params`."""
    data = {
        "format": 1,
        "name": "ducked-then-voices",
        "class": "test",
        "about": "A profile for a test: the scene turned down, then the voices. It stands for no substance.",
        "effects": [],
        "sound": [
            {"effect": "auditory-suppression", "standing": "guessed", "source": "a test", "params": {"quieting": [[0, 0], [1, 0.8]]}},
            {"effect": "auditory-hallucination", "standing": "guessed", "source": "a test", "params": {key: [[0, 0 if key == "amount" else value], [1, value]] for key, value in params.items()}},
        ],
    }
    return parse_profile(data)


def test_after_a_ducking_the_voices_are_set_against_the_input_not_against_the_ducked_scene():
    """AU-19, the owner's word of 2026-12-04 (the deliriant's voices could not be heard): `auditory-suppression`
    (`quieting` 0.8, 14 dB) before the voices at `amount` 0.1. Through `render_sound` the voices while speaking are 18 to
    22 dB under the input, as with no ducking (6 dB under `amount` 0.2's 12 to 16); set against the ducked scene they
    would be 32 to 36 dB under it. The guard turns nothing down, so the difference of the two renders is the voices."""
    rate = 48000
    x = sounds.noise(rate, 20.0, 0.25, channels=2, seed=3)
    ducked = render_sound(x, rate, ducked_then_voices(amount=0.0, talk=1.0), 1.0, seed=2)
    both = render_sound(x, rate, ducked_then_voices(amount=0.1, talk=1.0), 1.0, seed=2)
    for result in (ducked, both):
        assert (result.level_gain, result.peak_gain, result.tone_gain) == (1.0, 1.0, 1.0)
    scene = db(window_levels(x, rate).max()) - db(window_levels(ducked.samples, rate).max())
    assert abs(scene - 14.0) <= 0.5, scene  # the scene is ducked by 14 dB
    under = db(window_levels(x, rate).max()) - db(speaking_level(both.samples - ducked.samples, rate))
    assert 18.0 <= under <= 22.0, under
    # Run alone, the effect reads the sound it is handed: 18 to 22 dB under the ducked scene.
    handed = make(ducked.samples, rate, seed=2, amount=0.1, talk=1.0) - ducked.samples
    under = db(window_levels(ducked.samples, rate).max()) - db(speaking_level(handed, rate))
    assert 18.0 <= under <= 22.0, under
