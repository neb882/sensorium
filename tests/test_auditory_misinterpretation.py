"""Auditory misinterpretation (AU-14): `sensorium/sound/effects/auditory_misinterpretation.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, and check that it is off at `amount` 0,
repeatable, takes one number from the renderer's stream, places its phrases in seconds, says nothing over silence, is
never louder than what it replaces, gives a steady noise the band levels of the speech, takes every phrase's speech from
the voices' grains of the readings (since AU-18 no speech is made in code), and, through `render_sound` with `tests/profiles/misinterpretation.json`, stays under the loudness guard's
caps. **Nobody listens to anything here**, and nothing here says the sound is like anything.

The page's copy is held to this in `web/tests/sound-misinterpretation.test.mjs`.

It takes exactly one number from the renderer's stream; the seed taken from an unseeded generator was tried and
failed.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): When: over 300 seconds at
`every` 4 and `length` 2 the phrases start 4 seconds apart on average (within 0.4), unevenly, never overlap, are each
followed by at least a second of the clip as it is and last 1.7 to 2.3 seconds; at `length` 3 none is over 3 seconds;
`bands` is the nearest whole number; the phrases fall at the same seconds at 44100 and 48000 within a millisecond.
"""

import numpy as np
import pytest

from conftest import ROOT
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_hallucination as voices_module
from sensorium.sound.effects import auditory_misinterpretation as module
from sensorium.sound.guard import caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-misinterpretation")
PROFILE = ROOT / "tests/profiles/misinterpretation.json"
DRAFT = ROOT / "docs/drafts/deliriants-17.json"
SETTINGS = {"every": 4.0, "length": 2.0, "bands": 16.0}


def make(samples, sample_rate, /, seed=0, **given):
    """The effect's result with each parameter at its default, or at the number given."""
    values = {p.name: np.full(len(samples), float(given.get(p.name, p.default))) for p in EFFECT.params}
    return EFFECT(SoundContext(sample_rate, samples.shape[1], np.random.default_rng(seed))).apply(samples, values)


def seed_of(seed):
    """The number the effect draws from a stream seeded with `seed`."""
    return int(np.random.default_rng(seed).integers(0, 2**32))


def read_settings(**given):
    settings = {**SETTINGS, **given}
    return lambda name, t: settings[name]


def split(x, rate):
    """The clip below 150 Hz and the rest, each channel, as the effect splits it."""
    low = np.stack([voices_module.wall(x[:, c], module.LOW_CORNER, rate) for c in range(x.shape[1])], axis=1)
    return low, x - low


# --- off, repeatable, one number from the stream -------------------------------------------------------------------


def test_at_amount_0_it_returns_the_very_array():
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    assert make(x, 48000, amount=0.0, every=4.0) is x


def test_the_test_profile_gives_the_input_at_intensity_0():
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    assert render_sound(x, 48000, load_profile(PROFILE), 0.0, seed=0).samples is x


def test_the_draft_gives_the_input_at_intensity_0_and_has_the_effect_after_the_muffling():
    x = sounds.noise(44100, 6.0, 0.1, channels=2)
    draft = load_profile(DRAFT)
    assert render_sound(x, 44100, draft, 0.0, seed=0).samples is x
    assert [use.effect.name for use in draft.sound][:2] == ["auditory-suppression", "auditory-misinterpretation"]


def test_it_is_repeatable_and_the_seed_sets_it():
    x = sounds.noise(48000, 10.0, 0.05, channels=2)
    one = make(x, 48000, seed=4, amount=0.8, every=4.0)
    two = make(x, 48000, seed=4, amount=0.8, every=4.0)
    other = make(x, 48000, seed=5, amount=0.8, every=4.0)
    assert np.array_equal(one, two)
    assert not np.array_equal(one, other)
    assert not np.array_equal(one, x)


def test_it_takes_one_number_from_the_renderers_stream_and_nothing_more():
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    values = {p.name: np.full(len(x), 1.0 if p.name == "amount" else p.default) for p in EFFECT.params}
    given = np.random.default_rng(7)
    EFFECT(SoundContext(48000, 2, given)).apply(x, values)
    once = np.random.default_rng(7)
    once.integers(0, 2**32)
    assert given.bit_generator.state == once.bit_generator.state


def test_the_command_line_lists_it(capsys):
    assert main(["effects", "--sound"]) == 0
    out = capsys.readouterr().out
    assert "\nauditory-misinterpretation\n" in out
    for name in ("amount", "every", "length", "bands"):
        assert f"  {name}: " in out
    section = out.split("\nauditory-misinterpretation\n")[1].split("\n\n")[0]
    assert "  recorded: " not in section


# --- when -----------------------------------------------------------------------------------------------------------


def test_over_300_seconds_the_phrases_start_every_4_seconds_on_average_never_overlap_and_last_1_to_3_seconds():
    planned = module.schedule(1234, 300.0, read_settings())
    starts = np.array([h.phrase.start for h in planned])
    lengths = np.array([sum(h.phrase.lengths) for h in planned])
    gaps = np.diff(starts)
    assert len(planned) >= 60, len(planned)
    assert abs(gaps.mean() - 4.0) < 0.4, gaps.mean()
    assert gaps.std() > 0.3, "the gaps are even"
    assert (starts[1:] - (starts[:-1] + lengths[:-1]) >= module.PAUSE - 1e-9).all(), "a phrase is not followed by a second of the clip"
    assert lengths.min() >= 1.7 - 1e-9 and lengths.max() <= 2.3 + 1e-9, (lengths.min(), lengths.max())
    assert len({round(x, 3) for x in lengths}) > 10, "every phrase is as long as the next"
    longest = module.schedule(99, 300.0, read_settings(length=3.0, every=3.0))
    assert max(sum(h.phrase.lengths) for h in longest) <= module.LONGEST + 1e-9
    assert {h.bands for h in module.schedule(5, 60.0, read_settings(bands=11.6))} == {12}


def test_the_phrases_fall_at_the_same_seconds_at_44100_and_48000():
    starts = {}
    for rate in (44100, 48000):
        x = sounds.noise(rate, 20.0, 0.05, channels=2)
        changed = np.flatnonzero(np.any(make(x, rate, seed=6, amount=1.0, every=4.0) != x, axis=1))
        firsts = [changed[0]] + [b for a, b in zip(changed[:-1], changed[1:]) if b - a > rate // 2]
        starts[rate] = np.array(firsts) / rate
    assert len(starts[44100]) == len(starts[48000]) >= 3
    assert np.abs(starts[44100] - starts[48000]).max() < 0.001, starts


# --- what it says ---------------------------------------------------------------------------------------------------


def test_over_silence_nothing_speaks():
    rate = 48000
    x = sounds.silence(rate, 12.0, 2)
    assert np.array_equal(make(x, rate, amount=1.0, every=4.0), x)
    # Noise that stops: after it stops, the clip is as it was, though phrases still fall there.
    y = sounds.noise(rate, 24.0, 0.05, channels=2)
    y[12 * rate :] = 0.0
    out = make(y, rate, seed=2, amount=1.0, every=4.0)
    assert any(h.phrase.start > 12.1 for h in module.schedule(seed_of(2), 24.0, read_settings()))
    # The filters' memory of the noise dies away without ever reaching 0: what is left is under 1e-12 (-240 dB).
    assert np.abs(out[round(12.1 * rate) :]).max() < 1e-12
    assert not np.array_equal(out[: 12 * rate], y[: 12 * rate])


@pytest.mark.parametrize("name", ["noise", "sweep", "tone", "clicks"])
def test_the_shaped_sound_is_never_louder_than_what_it_replaces(name):
    """At `amount` 1 the clip above 150 Hz is replaced by the shaped sound over a phrase. Over every 0.4-second window the
    shaped part is no louder than the part it replaces, to 0.5 dB: the hold is worked out on blocks of 5 ms, and the
    gains run in straight lines between them."""
    rate = 48000
    x = sounds.SOUNDS[name](rate, 20.0, channels=2)
    y = make(x, rate, seed=1, amount=1.0, every=4.0)
    low, high = split(x, rate)
    shaped = y - low
    over = window_levels(shaped, rate) / np.maximum(window_levels(high, rate), 1e-30)
    assert over.max() <= 10 ** (0.5 / 20), f"a window of the shaped sound is {20 * np.log10(over.max()):.2f} dB over what it replaces"
    assert not np.array_equal(y, x)


def test_over_a_steady_noise_a_phrase_takes_the_band_levels_and_the_rhythm_of_the_speech():
    """The levels of the 16 bands, block by block through a phrase, follow the speech's (correlation of their logarithms
    over time, band by band, at least 0.6 on average, where the noise's own are near 0), and the level above 150 Hz swings
    as speech does (its spread over 15-ms blocks at least 2 dB, where the noise's is under 0.5 dB)."""
    rate = 48000
    x = sounds.noise(rate, 12.0, 0.05, channels=2)
    y = make(x, rate, seed=3, amount=1.0, every=4.0)
    seed = seed_of(3)
    voices = voices_module.traits(seed)
    b = rate // 200
    cut = module.edges(16)
    checked = 0
    for heard in module.schedule(seed, 12.0, read_settings()):
        phrase = heard.phrase
        start = round(phrase.start * rate)
        speech = voices_module.recorded_sound(phrase, voices, seed, rate)
        if start + len(speech) > len(x):
            continue
        inner = slice(round(0.1 * rate) // b, (len(speech) - round(0.1 * rate)) // b)
        part_y, part_x = y[start : start + len(speech)], x[start : start + len(speech)]

        def bands(z):
            return np.log10(np.array([module.energies(module.band(z, lo, hi, rate), b)[inner] for lo, hi in zip(cut[:-1], cut[1:])]) + 1e-30)

        said, heard_out, heard_in = bands(speech), bands(part_y[:, 0]), bands(part_x[:, 0])
        follows = np.mean([np.corrcoef(a, s)[0, 1] for a, s in zip(heard_out, said)])
        before = np.mean([np.corrcoef(a, s)[0, 1] for a, s in zip(heard_in, said)])
        assert follows >= 0.6 and abs(before) < 0.2, (follows, before)
        swing_out = np.std(10 * np.log10(module.energies(split(part_y, rate)[1], b)[inner]))
        swing_in = np.std(10 * np.log10(module.energies(split(part_x, rate)[1], b)[inner]))
        assert swing_out >= 2.0 and swing_in < 0.5, (swing_out, swing_in)
        checked += 1
    assert checked >= 2


def test_every_phrases_speech_is_the_voices_grains_short_and_shuffled(monkeypatch):
    """No word survives: every phrase's speech is `recorded_sound` of the voices (AU-08), whose grains are 60 to 150 ms
    and each starts at least a second of the reading away from the one before it. Since AU-18 there is no other speech."""
    rate = 44100
    used = []
    original = module.recorded_sound

    def spy(phrase, voices, seed, sample_rate):
        used.append((phrase, seed))
        return original(phrase, voices, seed, sample_rate)

    monkeypatch.setattr(module, "recorded_sound", spy)
    x = sounds.noise(rate, 30.0, 0.05, channels=2)
    make(x, rate, seed=8, amount=1.0, every=4.0)
    assert len(used) >= 5
    assert [phrase for phrase, _ in used] == [h.phrase for h in module.schedule(seed_of(8), 30.0, read_settings())]
    readings = voices_module.recordings()
    step = round(voices_module.SPACING * voices_module.FILE_RATE)
    for phrase, seed in used:
        assert not phrase.whisper
        voices = voices_module.traits(seed)
        reading = readings[voices_module.recording_for(phrase.voice, voices)]
        room = len(reading.samples) - round(voices_module.LONGEST_GRAIN * voices_module.FILE_RATE)
        grains = voices_module.grains(phrase, voices[phrase.voice], seed, reading)
        assert len(grains) >= 10
        for grain in grains:
            assert 0.06 * voices_module.FILE_RATE - 1 <= grain.length <= 0.15 * voices_module.FILE_RATE + 1
        for a, c in zip(grains[:-1], grains[1:]):
            apart = abs(c.start - a.start)
            assert min(apart, room - apart) >= step, "two grains follow each other in the reading"
    assert not hasattr(voices_module, "phrase_sound") and not hasattr(module, "phrase_sound")


# --- under the guard ------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", [44100, 48000])
def test_through_render_sound_at_intensity_1_the_output_is_under_the_caps(rate):
    profile = load_profile(PROFILE)
    for sound, made in sounds.SOUNDS.items():
        x = made(rate, 12.0, channels=2)
        limits = caps(x, rate)
        result = render_sound(x, rate, profile, 1.0, seed=0)
        assert window_levels(result.samples, rate).max() <= limits.cap * (1 + 1e-9), sound
        assert channel_levels(result.samples, rate).max() <= limits.channel_cap * (1 + 1e-9), sound
        assert np.abs(result.samples).max() <= limits.ceiling, sound
