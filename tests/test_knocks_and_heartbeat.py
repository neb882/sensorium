"""Knocks, steps and a slow heartbeat (AU-10): `sensorium/sound/effects/knocks.py` and `heartbeat.py`.

The tests hand each effect one array for each parameter, as `render_sound` does, and check that it is off at `amount` 0,
repeatable, takes one number from the renderer's stream, places its events in seconds, lets every resonance die, and,
through `render_sound` with `tests/profiles/knocks.json` and `heartbeat.json`, stays under the loudness guard's caps.
**Nobody listens to anything here**, and nothing here says the sounds are like anything.

The tests of `tests/test_sound_effects.py` find both effects by themselves as well.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Each returns the very
array at `amount` 0 and its test profile gives the input at intensity 0 (proven by a break of the `off` check); each
is repeatable, another seed gives another sound, and each takes exactly one number from the renderer's stream (proven
by a break: the seed from an unseeded generator); `effects --sound` lists both.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import heartbeat as heart_module
from sensorium.sound.effects import knocks as knock_module
from sensorium.sound import modal
from sensorium.sound.guard import caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

KNOCKS = get_sound_effect("knocks")
HEARTBEAT = get_sound_effect("heartbeat")
ALONE = {"knocks": (KNOCKS, {"amount": 1.0, "every": 4.0, "steps": 0.3, "near": 0.5}), "heartbeat": (HEARTBEAT, {"amount": 1.0, "rate": 60.0})}
PROFILES = {"knocks": ROOT / "tests/profiles/knocks.json", "heartbeat": ROOT / "tests/profiles/heartbeat.json"}


def make(effect, samples, sample_rate, /, seed=0, **given):
    """The effect's result with each parameter at its default, or at the number given."""
    values = {p.name: np.full(len(samples), float(given.get(p.name, p.default))) for p in effect.params}
    return effect(SoundContext(sample_rate, samples.shape[1], np.random.default_rng(seed))).apply(samples, values)


def runs(y, sample_rate, quiet=1.0):
    """The start, in seconds, of each stretch of sound that follows at least `quiet` seconds of exact silence."""
    loud = np.flatnonzero(np.any(y != 0.0, axis=1))
    if not len(loud):
        return []
    starts = [loud[0]] + [b for a, b in zip(loud[:-1], loud[1:]) if b - a > quiet * sample_rate]
    return [s / sample_rate for s in starts]


# --- off, repeatable, one number from the stream -------------------------------------------------------------------


@pytest.mark.parametrize("effect", [KNOCKS, HEARTBEAT], ids=["knocks", "heartbeat"])
def test_at_amount_0_it_returns_the_very_array(effect):
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    assert make(effect, x, 48000, amount=0.0) is x


@pytest.mark.parametrize("effect", [KNOCKS, HEARTBEAT], ids=["knocks", "heartbeat"])
def test_it_is_repeatable_and_the_seed_sets_it(effect):
    x = sounds.noise(48000, 12.0, 0.05, channels=2)
    given = {"every": 4.0} if effect is KNOCKS else {}
    one = make(effect, x, 48000, seed=4, amount=0.8, **given)
    two = make(effect, x, 48000, seed=4, amount=0.8, **given)
    other = make(effect, x, 48000, seed=5, amount=0.8, **given)
    assert np.array_equal(one, two)
    assert not np.array_equal(one, other)
    assert not np.array_equal(one, x)


@pytest.mark.parametrize("effect", [KNOCKS, HEARTBEAT], ids=["knocks", "heartbeat"])
def test_it_takes_one_number_from_the_renderers_stream_and_nothing_more(effect):
    x = sounds.noise(48000, 6.0, 0.1, channels=2)
    values = {p.name: np.full(len(x), 1.0 if p.name == "amount" else p.default) for p in effect.params}
    given = np.random.default_rng(7)
    effect(SoundContext(48000, 2, given)).apply(x, values)
    once = np.random.default_rng(7)
    once.integers(0, 2**32)
    assert given.bit_generator.state == once.bit_generator.state


def test_the_command_line_lists_both(capsys):
    assert main(["effects", "--sound"]) == 0
    out = capsys.readouterr().out
    assert "\nknocks\n" in out and "\nheartbeat\n" in out


# --- knocks ---------------------------------------------------------------------------------------------------------


def test_over_120_seconds_at_every_4_no_two_events_start_under_4_seconds_apart_and_the_gaps_are_uneven():
    rate = 48000
    y = make(KNOCKS, sounds.silence(rate, 120.0, 2), rate, seed=2, amount=1.0, every=4.0)
    starts = runs(y, rate)
    gaps = np.diff(starts)
    assert len(starts) >= 20, starts
    assert gaps.min() >= 4.0 - 1e-9, gaps.min()
    assert gaps.std() > 0.05, "the gaps are even"
    planned = [e.start for e in knock_module.schedule(1234, 120.0, lambda name, t: {"every": 4.0, "steps": 0.3, "near": 0.3}[name])]
    assert np.diff(planned).min() >= 4.0 and len(planned) >= 20
    # Both kinds come up.
    kinds = {e.step for e in knock_module.schedule(1234, 600.0, lambda name, t: {"every": 4.0, "steps": 0.3, "near": 0.3}[name])}
    assert kinds == {True, False}


def test_each_knock_and_step_falls_by_60_db_within_1_second():
    """Each event's resonances, struck once, and the event's own sound: 1 second after a hit, the energy over 10
    milliseconds is at least 60 dB under the loudest 10 milliseconds."""
    rate = 48000
    read = lambda name, t: {"every": 4.0, "steps": 0.5, "near": 1.0}[name]  # noqa: E731
    events = knock_module.schedule(99, 300.0, read)
    assert len(events) >= 40 and {e.step for e in events} == {True, False}
    w = rate // 100
    for ev in events:
        assert all(fall < 1.0 for _, fall, _ in ev.modes)
        struck = np.zeros(2 * rate)
        struck[: len(modal.pulse(ev.impulse, rate))] = modal.pulse(ev.impulse, rate)
        once = modal.wall(modal.ring(struck, ev.modes, rate), 500.0 * 16.0**ev.near, rate)
        energy = (once[: (len(once) // w) * w] ** 2).reshape(-1, w).mean(axis=1)
        assert energy[100:].max() <= 1e-6 * energy.max(), (ev.number, 10 * math.log10(energy[100:].max() / energy.max()))
        # The event's own sound after its last hit.
        sound = knock_module.event_sound(ev, 99, rate)
        last = round(ev.hits[-1] * rate)
        tail = (sound[last:] ** 2)[: ((len(sound) - last) // w) * w].reshape(-1, w).mean(axis=1)
        assert tail[99:].max() <= 1e-6 * tail.max()


def test_the_events_start_at_the_same_seconds_at_44100_and_48000():
    starts = {}
    for rate in (44100, 48000):
        y = make(KNOCKS, sounds.silence(rate, 120.0, 1), rate, seed=3, amount=1.0, every=4.0)
        starts[rate] = runs(y, rate)
    assert len(starts[44100]) == len(starts[48000]) >= 20
    assert np.max(np.abs(np.subtract(starts[44100], starts[48000]))) < 0.001


# --- heartbeat ------------------------------------------------------------------------------------------------------


def test_at_rate_60_over_30_seconds_there_are_30_pairs():
    rate = 48000
    y = make(HEARTBEAT, sounds.silence(rate, 30.0, 1), rate, seed=1, amount=1.0, rate=60.0)[:, 0]
    w = rate // 100
    level = np.sqrt((y[: (len(y) // w) * w] ** 2).reshape(-1, w).mean(axis=1))
    # A lub: the level over 10 milliseconds crosses half the loudest, and no lub was in the 0.5 seconds before.
    above = np.flatnonzero((level[1:] >= 0.5 * level.max()) & (level[:-1] < 0.5 * level.max())) + 1
    lubs = []
    for a in above:
        if not lubs or a - lubs[-1] > 50:
            lubs.append(a)
    assert abs(len(lubs) - 30) <= 1, len(lubs)
    # Each has its dub: between 0.15 and 0.35 seconds after the lub the level rises again, to over a tenth of the
    # loudest.
    for a in lubs[:-1]:
        after = level[a + 15 : a + 36]
        assert after.max() > 0.1 * level.max() and after.max() > 1.5 * after[0], a / 100
    assert abs(len(heart_module.beats(1234, 30.0, lambda name, t: 60.0)) - 30) <= 1


def test_nothing_above_250_hz_comes_within_40_db_of_the_thumps():
    rate = 48000
    y = make(HEARTBEAT, sounds.silence(rate, 30.0, 1), rate, seed=1, amount=1.0, rate=90.0)[:, 0]
    power = np.abs(np.fft.rfft(y)) ** 2
    hz = np.fft.rfftfreq(len(y), 1.0 / rate)
    centres = 20.0 * 2.0 ** (np.arange(0, 31) / 3.0)  # third-octave bands from 20 Hz to about 20 kHz
    bands = np.array([power[(hz >= c * 2 ** (-1 / 6)) & (hz < c * 2 ** (1 / 6))].sum() for c in centres])
    peak = bands.max()
    assert centres[bands.argmax()] < 100
    high = bands[centres * 2 ** (-1 / 6) >= 250.0]
    assert 10 * math.log10(high.max() / peak) <= -40.0


# --- how loud: by the largest sample ---------------------------------------------------------------------------------


def test_the_clips_largest_sample_is_taken_over_the_3_seconds_before():
    rate = 8000
    x = np.zeros((10 * rate, 2))
    x[2 * rate + 7, 1] = -0.4
    x[6 * rate, 0] = 0.1
    peak = modal.clip_peak(x, rate)
    block = rate // 200
    first = (2 * rate + 7) // block * block
    assert np.all(peak[:first] == 0.0)
    assert np.all(peak[first : first + 3 * rate - block] == 0.4)
    assert np.all(peak[first + 3 * rate + block : 6 * rate] == 0.0)
    assert np.all(peak[6 * rate : 9 * rate - block] == 0.1) and np.all(peak[9 * rate + block :] == 0.0)
    assert np.array_equal(modal.reference(x, rate), 0.5 * np.maximum(peak, modal.QUIET_PEAK))


@pytest.mark.parametrize("effect", [KNOCKS, HEARTBEAT], ids=["knocks", "heartbeat"])
@pytest.mark.parametrize("rate", [44100, 48000])
def test_at_amount_1_the_largest_added_sample_is_half_the_clips_largest(effect, rate):
    """Over noise whose largest sample is 0.2, at `amount` 1 and `near` 1 (an event 0.8 to 1 near: 0.9 to 1 of full
    size), and beats at 0.9 to 1 of the heart's strength: the added sound's largest sample is 0.09 to 0.1."""
    x = sounds.noise(rate, 30.0, 0.2, channels=2)
    given = {"amount": 1.0, "near": 1.0, "every": 4.0} if effect is KNOCKS else {"amount": 1.0}
    added = make(effect, x, rate, seed=2, **given) - x
    assert np.abs(x).max() > 0.199
    assert 0.089 <= np.abs(added).max() <= 0.1 * (1 + 1e-9)


@pytest.mark.parametrize("name", ["knocks", "heartbeat"])
def test_over_silence_at_amount_1_the_guard_does_nothing(name):
    x = sounds.silence(48000, 20.0, 2)
    result = render_sound(x, 48000, load_profile(ROOT / f"tests/profiles/{name}.json"), 1.0, seed=0)
    assert np.abs(result.samples).max() > 0.03
    assert result.level_gain == 1.0 and result.peak_gain == 1.0


# --- under the guard ------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("name", sorted(PROFILES))
@pytest.mark.parametrize("rate", [44100, 48000])
def test_at_amount_1_no_window_of_the_output_is_louder_than_the_inputs_loudest(name, rate):
    """Through `render_sound` at intensity 1 (`amount` 1) over the four test sounds and silence, 12 seconds each. The
    effect alone makes the sound louder than the input's loudest somewhere; the guard holds it to the caps."""
    profile = load_profile(PROFILES[name])
    louder = 0
    for sound, made in sounds.SOUNDS.items():
        x = made(rate, 12.0, channels=2)
        limits = caps(x, rate)
        effect, given = ALONE[name]
        alone = make(effect, x, rate, **given)
        if window_levels(alone, rate).max() > limits.cap * 1.0001 or np.abs(alone).max() > limits.ceiling * 1.0001:
            louder += 1
        result = render_sound(x, rate, profile, 1.0, seed=0)
        assert result.samples is not x
        assert window_levels(result.samples, rate).max() <= limits.cap * (1 + 1e-9), sound
        assert channel_levels(result.samples, rate).max() <= limits.channel_cap * (1 + 1e-9), sound
        assert np.abs(result.samples).max() <= limits.ceiling, sound
    assert louder >= 2, "the effect alone never passed the caps, so the guard was not tried"


@pytest.mark.parametrize("name", sorted(PROFILES))
def test_the_test_profile_gives_the_input_at_intensity_0(name):
    x = sounds.noise(48000, 4.0, 0.1, channels=2)
    assert render_sound(x, 48000, load_profile(PROFILES[name]), 0.0, seed=0).samples is x


def test_the_heartbeat_starts_at_the_same_second_at_44100_and_48000():
    """Nothing is drawn at the rate's own samples: the beats of 44100 and 48000 are at the same seconds."""
    times = {}
    for rate in (44100, 48000):
        y = make(HEARTBEAT, sounds.silence(rate, 10.0, 1), rate, seed=6, amount=1.0)
        first = np.flatnonzero(np.abs(y[:, 0]) > 1e-12)[0]
        times[rate] = first / rate
    assert abs(times[44100] - times[48000]) < 0.001
