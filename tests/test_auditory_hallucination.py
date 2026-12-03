"""Auditory hallucination's voices (AU-05): `sensorium/sound/effects/auditory_hallucination.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, and check that it is repeatable, that
two sample rates give the same voices, how loud the voices are against the clip's own sound and over silence, that no
band above 2 kHz holds a tone, and then the draft `docs/drafts/dph-datura-8.json` under the loudness guard. **Nobody
listens to anything here**, and nothing here says the voices sound like anything.

The tests of `tests/test_sound_effects.py` find the effect by itself (unchanged at its defaults, repeatable, finite,
writes into nothing).
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_hallucination as module
from sensorium.sound.guard import QUIET_LEVEL, caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-hallucination")
DRAFT = ROOT / "docs/drafts/dph-datura-8.json"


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
    """Phrases, syllables and pitches are drawn in seconds; the noise is drawn at each rate's own length, so the levels
    over windows of 0.1 seconds agree and the samples do not."""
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
    # The voices are at the quiet level over a phrase, and louder over its loudest 0.4 seconds: the guard turns those
    # down, by about 6 dB at most here (a gain of 0.50 at both rates, measured on 2026-12-03).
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


def test_a_murmurs_pitch_never_holds_for_0_6_seconds():
    """Over every stretch of 0.6 seconds of a phrase the pitch moves by more than half a semitone."""
    for seed in range(40):
        voices = module.traits(seed)
        for phrase in module.schedule(seed, 30.0, lambda name, t: {"voices": 6, "talk": 1, "whisper": 0}.get(name, 0.5)):
            times = np.arange(math.ceil(sum(phrase.lengths) * module.POINTS) + 2) / module.POINTS
            _, _, pitch, _ = module._syllables(phrase, voices[phrase.voice], seed, times)
            semitones = 12.0 * np.log2(pitch)
            reach = round(0.6 * module.POINTS)
            for start in range(0, len(semitones) - reach):
                part = semitones[start : start + reach]
                assert part.max() - part.min() > 0.5, (seed, phrase.voice, phrase.number, start)


def test_the_voiced_sound_has_nothing_above_4_khz():
    rate = 48000
    points = np.arange(2 * module.POINTS + 2) / module.POINTS
    pitch = 90.0 * 2.0 ** (points)  # 90 Hz up to about 360 Hz
    voiced = module._voiced(points, pitch, np.ones(len(points)), 0.0, 2 * rate, rate)
    power = np.abs(np.fft.rfft(voiced * np.hanning(len(voiced)))) ** 2
    f = np.fft.rfftfreq(len(voiced), 1.0 / rate)
    assert power[f > module.VOICED_TOP + 50.0].sum() < 1e-6 * power.sum()
    assert power[(f > 2000.0) & (f < module.VOICED_FADE)].sum() > 0.1 * power.sum()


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
    # The classic resonator, worked as a loop, where the centre holds still.
    centre, width = 700.0, 130.0
    r, t = math.exp(-math.pi * width / rate), 2 * math.pi * centre / rate
    gain, y1, y2, classic = 1 - 2 * r * math.cos(t) + r * r, 0.0, 0.0, []
    for value in x.tolist():
        y = gain * value + 2 * r * math.cos(t) * y1 - r * r * y2
        classic.append(y)
        y1, y2 = y, y1
    assert np.max(np.abs(module.resonate(x, np.full(blocks, centre), width, size, rate) - classic)) < 1e-9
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
    assert voices.values(1.0) == {"amount": 0.25, "voices": 4.0, "whisper": 0.6, "talk": 0.5, "near": 0.25, "spread": 0.7}
    assert voices.values(0.3)["amount"] == 0.0
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    assert render_sound(x, 48000, draft, 0.0, seed=0).samples is x
    assert np.array_equal(make(x, 48000, amount=0.0), x) and make(x, 48000, amount=0.0) is x
