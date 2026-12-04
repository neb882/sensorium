"""Auditory distortion's other three parts (AU-06): the waver, the echo and the room, in
`sensorium/sound/effects/auditory_distortion.py`, beside the comb that `tests/test_auditory_distortion.py` tests.

The tests hand the effect one array for each parameter, as `render_sound` does. They check that each part is skipped,
bit for bit, while its strength is 0; the waver's swing of pitch, the echo's clicks and the room's tail against the
module's arithmetic, at 44100 and 48000; that no part is louder by itself; and the parts under the loudness guard,
alone and through `tests/profiles/distortion.json`. **Nobody listens to anything here.**

The tests of `tests/test_sound_effects.py` find the new parameters by themselves (unchanged at the defaults, repeatable,
finite, writes into nothing). The hashes of what `distortion.json` makes are in `tests/test_sound_golden.py`, and the
hashes of `comb.json` there hold the comb's bits with the new parts off.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_distortion as module
from sensorium.sound.guard import caps, channel_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("auditory-distortion")
DISTORTION = ROOT / "tests/profiles/distortion.json"
RATES = (44100, 48000)
SOUNDS = ("tone", "sweep", "clicks", "noise")


def make(samples, sample_rate, /, **given):
    """The effect's result with each parameter at its default, or at the number (or array) given."""

    def full(value):
        return np.broadcast_to(np.asarray(value, dtype=np.float64), (len(samples),)).copy()

    values = {p.name: full(given.get(p.name, p.default)) for p in EFFECT.params}
    return EFFECT(SoundContext(sample_rate, samples.shape[1], np.random.default_rng(0))).apply(samples, values)


def click(rate, seconds, at=0, channels=1, size=0.5):
    x = np.zeros((round(seconds * rate), channels))
    x[at] = size
    return x


# --- each part is skipped while its strength is 0 -------------------------------------------------------------------

# Each part's character parameters away from their defaults, so that a part that is not skipped would show.
CHARACTER = {
    "waver": {"pace": 1.7},
    "echo": {"gap": 120.0, "repeats": 0.7},
    "room": {"decay": 1.0, "damping": 0.9},
}
ON = {"waver": {"waver": 40.0}, "echo": {"echo": 0.6}, "room": {"room": 0.6}}


@pytest.mark.parametrize("part", sorted(CHARACTER))
def test_a_part_whose_strength_is_0_changes_no_bit_of_the_comb(part):
    rate = 44100
    x = sounds.noise(rate, 1.0, 0.25, 2)
    comb = {"mix": 0.5, "feedback": 0.7}
    alone = make(x, rate, **comb)
    assert np.array_equal(make(x, rate, **comb, **CHARACTER[part]), alone), part
    # The part on changes the sound, with the comb and without it.
    assert not np.array_equal(make(x, rate, **comb, **CHARACTER[part], **ON[part]), alone), part
    by_itself = make(x, rate, **CHARACTER[part], **ON[part])
    assert by_itself is not x and not np.array_equal(by_itself, x), part


def test_character_parameters_alone_switch_nothing_on():
    x = sounds.noise(48000, 0.2, 0.25, 2)
    settings = {key: value for character in CHARACTER.values() for key, value in character.items()}
    assert make(x, 48000, **settings) is x


# --- the waver ------------------------------------------------------------------------------------------------------


def cents_of_each_cycle(y, rate, hertz):
    """The pitch of each cycle of a tone, in cents from `hertz`, from the times of its rising zero crossings (each
    placed by a straight line between the two samples beside it), and the time each cycle starts."""
    s = y[:, 0]
    i = np.nonzero((s[:-1] < 0.0) & (s[1:] >= 0.0))[0]
    t = (i + s[i] / (s[i] - s[i + 1])) / rate
    return 1200.0 * np.log2(1.0 / np.diff(t) / hertz), t[:-1]


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("waver", [15.0, 30.0, 60.0])
@pytest.mark.parametrize("pace", [0.5, 2.0])
def test_a_steady_tone_rises_by_waver_cents_and_falls_by_the_formulas_amount(rate, waver, pace):
    hertz = 997.0
    y = make(sounds.tone(rate, 3.0, hertz, 0.25, 1), rate, waver=waver, pace=pace)
    cents, starts = cents_of_each_cycle(y, rate, hertz)
    cents = cents[starts > 0.25]  # past the start, where the delay reads the silence before the clip
    fall = 1200.0 * math.log2(2.0 - 2.0 ** (waver / 1200.0))
    said = (rate, waver, pace, cents.max(), cents.min(), fall)
    assert abs(cents.max() - waver) <= 1.0, said
    assert abs(cents.min() - fall) <= 1.0, said
    assert cents.min() < -waver, said  # the fall is the larger


def test_the_fall_at_60_cents_is_about_62():
    assert 1200.0 * math.log2(2.0 - 2.0 ** (60.0 / 1200.0)) == pytest.approx(-62.2, abs=0.05)
    assert "about 62.2 cents down at 60 up" in module.__doc__


def test_the_waver_reads_the_input_alone_at_its_own_sample_when_waver_is_0_and_zeros_before_the_clip():
    rate = 8000
    d = module.waver_delays(np.zeros(4), np.full(4, 0.5), 100, rate)
    assert np.array_equal(d, np.zeros(4))
    # The swing's place is set by the seconds of the sample, as the comb's.
    d = module.waver_delays(np.full(1, 30.0), np.full(1, 0.5), rate // 2, rate)
    depth = (2.0 ** (30.0 / 1200.0) - 1.0) / (2.0 * math.pi * 0.5)
    assert d[0] == pytest.approx(depth * rate * (1.0 + math.sin(2.0 * math.pi * 0.5 * 0.5)), rel=1e-12)
    x = np.arange(1.0, 6.0)[:, None]
    assert np.array_equal(module._read(x, np.array([0.0, 0.5, 2.25, 4.0, 4.5]), 0)[:, 0], [1.0, 1.5, 0.75, 0.0, 0.5])


# --- the echo -------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("gap", [250.0, 333.3])
@pytest.mark.parametrize("echo, repeats", [(0.4, 0.45), (1.0, 0.8), (0.7, 0.0)])
def test_a_click_comes_out_followed_by_clicks_gap_apart_each_repeats_times_the_one_before(rate, gap, echo, repeats):
    at, size = 100, 0.5
    y = make(click(rate, 2.0, at, size=size), rate, echo=echo, gap=gap, repeats=repeats)[:, 0]
    d = gap / 1000.0 * rate
    said = (rate, gap, echo, repeats)
    assert y[at] == pytest.approx((1.0 - echo) * size, rel=1e-3), said
    found = 0.0
    for m in range(1, 1 + math.floor((len(y) - at - 3) / d)):
        middle = at + m * d
        near = y[math.floor(middle) - 2 : math.floor(middle) + 4]
        expected = echo * (1.0 - repeats) * repeats ** (m - 1) * size
        assert near.sum() == pytest.approx(expected, rel=1e-3, abs=1e-15), (said, m)
        assert np.all(near >= 0.0), (said, m)
        found += near.sum()
    # Nothing else: every sample but the click and its echoes is 0.
    assert y.sum() == pytest.approx((1.0 - echo) * size + found, rel=1e-12), said


# --- the room -------------------------------------------------------------------------------------------------------


def window_db(y, rate, seconds=0.05):
    """The level in decibels of each window of `seconds` of the first channel, and the time of each window's middle."""
    w = round(seconds * rate)
    m = len(y) // w
    energy = np.mean(y[: m * w, 0].reshape(m, w) ** 2, axis=1)
    return 10.0 * np.log10(energy), (np.arange(m) + 0.5) * w / rate


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("decay", [0.5, 2.5, 6.0])
@pytest.mark.parametrize("damping", [0.0, 0.5, 1.0])
def test_a_clicks_tail_falls_by_60_db_in_decay_seconds(rate, decay, damping):
    y = make(click(rate, decay * 1.2 + 0.2), rate, room=1.0, decay=decay, damping=damping)
    level, t = window_db(y, rate)
    inside = (t > 0.1) & (t < decay)
    slope = np.polyfit(t[inside], level[inside], 1)[0]
    # Measured: the time is that of `decay` at `damping` 0, and 6 to 9 percent short of it with damping, where the high
    # notes die first.
    assert -60.0 / slope == pytest.approx(decay, rel=0.15), (rate, decay, damping, -60.0 / slope)


def band_db(y, rate, start, stop, low, high):
    """The energy in decibels of the first channel between `start` and `stop` seconds, in the band `low` to `high` Hz."""
    piece = y[round(start * rate) : round(stop * rate), 0]
    power = np.abs(np.fft.rfft(piece)) ** 2
    bins = np.fft.rfftfreq(len(piece), 1.0 / rate)
    return 10.0 * math.log10(power[(bins >= low) & (bins < high)].sum())


@pytest.mark.parametrize("rate", RATES)
def test_with_damping_1_the_high_notes_of_the_tail_die_faster_than_the_low(rate):
    def falls(damping):
        y = make(click(rate, 1.2), rate, room=1.0, decay=2.5, damping=damping)
        low = band_db(y, rate, 0.1, 0.3, 50.0, 1000.0) - band_db(y, rate, 0.7, 0.9, 50.0, 1000.0)
        high = band_db(y, rate, 0.1, 0.3, 4000.0, 16000.0) - band_db(y, rate, 0.7, 0.9, 4000.0, 16000.0)
        return low, high

    low, high = falls(1.0)
    assert high > low + 10.0, (rate, low, high)
    low, high = falls(0.0)
    assert abs(high - low) < 3.0, (rate, low, high)  # without damping the two fall together


def test_the_rooms_delays_are_whole_samples_and_a_clip_of_three_channels_repeats_the_pair():
    assert module.room_delays(44100, 0)[0] == 1116 and module.room_delays(44100, 1)[0] == 1139
    assert module.room_delays(48000, 2) == module.room_delays(48000, 0) != module.room_delays(48000, 1)
    rate = 8000
    first = sounds.noise(rate, 0.3, 0.25, 1)
    x = np.repeat(first, 3, axis=1)
    y = make(x, rate, room=1.0)
    assert np.array_equal(y[:, 0], y[:, 2]) and not np.array_equal(y[:, 0], y[:, 1])
    assert np.array_equal(make(first, rate, room=1.0)[:, 0], y[:, 0])  # mono takes the first channel's delays


# --- no louder by itself --------------------------------------------------------------------------------------------
# These guard loudness, and were proven by a break (with PYTHONDONTWRITEBYTECODE=1): with the echo taking all of the
# input (`hn` in place of `(1.0 - rn) * hn` in `_echo_line`), and with each comb of the room taking all of the input
# (`xn` in place of `(1.0 - gn) * xn` in `_room_comb`), each fails.

# 0.01 dB. A window of the guard can come out a little louder than the input's loudest, for two reasons, both measured
# by AU-06's builder on these cases. The waver moves a tone's pitch, so a window of 0.4 seconds no longer holds whole
# cycles of it, and a burst that the waver slows fills a window a little more: up to 0.0026 dB, on the sweep at 44100
# with `pace` 0.1 (0.0014 dB on the tone at 48000 with the defaults). And an echo with `repeats` 0 is the input moved by
# `gap`, so its windows are the input's windows that start between the guard's lines, which can be louder than those
# on the lines (`sensorium/sound/guard.py`): up to 0.00044 dB, on the sweep at 44100. Breaking the `1 - repeats` scale
# of the echo or the `1 - g` scale of the room makes the sound louder by decibels, not by this.
WINDOW_ALLOWANCE = 10 ** (0.01 / 20)

TOPS = {
    "waver": {"waver": 60.0},
    "waver, quick": {"waver": 60.0, "pace": 2.0},
    "waver, slow": {"waver": 60.0, "pace": 0.1},
    "echo": {"echo": 1.0},
    "echo, long and short": {"echo": 1.0, "repeats": 0.8, "gap": 50.0},
    "echo, once": {"echo": 1.0, "repeats": 0.0, "gap": 600.0},
    "room": {"room": 1.0},
    "room, long": {"room": 1.0, "decay": 6.0, "damping": 0.0},
    "room, short and dull": {"room": 1.0, "decay": 0.5, "damping": 1.0},
    "all four": {"mix": 1.0, "waver": 60.0, "echo": 1.0, "room": 1.0},
    "all four, long": {"mix": 1.0, "feedback": 0.9, "waver": 60.0, "echo": 1.0, "repeats": 0.8, "room": 1.0, "decay": 6.0, "damping": 0.0},
}


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("name", SOUNDS)
@pytest.mark.parametrize("top", sorted(TOPS))
def test_no_part_makes_a_sample_larger_or_a_window_louder_than_the_guards_caps(top, name, rate):
    x = getattr(sounds, name)(rate, channels=2)
    y = make(x, rate, **TOPS[top])
    limits = caps(x, rate)
    said = (top, name, rate)
    # The sample bound is proven (the module's text), and its relative allowance is for rounding in the mixes.
    assert np.abs(y).max() <= np.abs(x).max() * (1 + 1e-12), said
    # The window bound is not proven, and holds within WINDOW_ALLOWANCE: see its text.
    assert window_levels(y, rate).max() <= limits.cap * WINDOW_ALLOWANCE, said
    assert channel_levels(y, rate).max() <= limits.channel_cap * WINDOW_ALLOWANCE, said


def top_profile(settings):
    """A profile whose one sound entry rises from the effect's defaults at intensity 0 to `settings` at intensity 1."""
    params = {key: [[0, EFFECT_DEFAULTS[key] if key in STRENGTH_NAMES else value], [1, value]] for key, value in settings.items()}
    entry = {"effect": "auditory-distortion", "standing": "guessed", "source": "the tests", "params": params}
    return parse_profile({"format": 1, "name": "top", "class": "test", "about": "the tests", "effects": [], "sound": [entry]})


EFFECT_DEFAULTS = {p.name: p.default for p in EFFECT.params}
STRENGTH_NAMES = {p.name for p in EFFECT.params if p.strength}
GUARDED = {
    "waver": top_profile(TOPS["waver"]),
    "echo": top_profile(TOPS["echo"]),
    "room": top_profile(TOPS["room"]),
    "all four": top_profile(TOPS["all four"]),
    "distortion.json": load_profile(DISTORTION),
}


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("name", SOUNDS)
@pytest.mark.parametrize("profile", sorted(GUARDED))
def test_under_the_guard_the_guard_does_nothing_but_trim_the_waver_by_a_hair(profile, name, rate):
    x = getattr(sounds, name)(rate, channels=2)
    result = render_sound(x, rate, GUARDED[profile], 1.0)
    said = f"{profile} {name} {rate}: gains {result.level_gain} and {result.peak_gain}, not finite {result.not_finite}"
    assert result.not_finite == 0 and result.peak_gain == 1.0, said
    if profile == "waver":
        # The waver alone at 60 cents makes a window of the tone at 48000 and of the sweep at 44100 a little louder than
        # the input's loudest (WINDOW_ALLOWANCE says why), and the guard turns it down: measured, a level gain of
        # 0.99984 (0.0014 dB) at the least. With the comb before it, as in "all four" and `distortion.json`, it does not.
        assert 10 ** (-0.01 / 20) <= result.level_gain <= 1.0, said
    else:
        assert result.level_gain == 1.0, said
    assert result.samples is not x and not np.array_equal(result.samples, x), said


def test_intensity_0_through_distortion_gives_the_samples_back_the_same_object():
    x = sounds.noise(48000, 0.5, 0.25, 2)
    result = render_sound(x, 48000, load_profile(DISTORTION), 0.0)
    assert result.samples is x and result.level_gain == 1.0 and result.peak_gain == 1.0


# --- how it is worked -----------------------------------------------------------------------------------------------


def test_the_size_of_a_piece_changes_nothing_with_every_part_on(monkeypatch):
    rate = 44100
    x = sounds.noise(rate, 2.0, 0.25, 2)
    along = np.linspace(0.0, 1.0, len(x))
    values = {
        "mix": 0.2 + 0.8 * along, "feedback": 0.9 * along, "delay": 0.5 + 14.5 * along, "sweep": 0.9 - 0.9 * along,
        "waver": 60.0 * along, "pace": 1.3,
        "echo": 0.1 + 0.9 * along, "gap": 50.0 + 550.0 * along, "repeats": 0.8 - 0.8 * along,
        "room": 1.0 - along, "decay": 0.5 + 5.5 * along, "damping": along,
    }
    results = []
    for chunk in (1000, 65536):
        monkeypatch.setattr(module, "CHUNK", chunk)
        results.append(make(x, rate, **values))
    assert np.array_equal(results[0], results[1])
    # A piece of one sample gives the same too.
    short = {key: value[:3000] if np.ndim(value) else value for key, value in values.items()}
    monkeypatch.setattr(module, "CHUNK", 1)
    one = make(x[:3000], rate, **short)
    monkeypatch.setattr(module, "CHUNK", 65536)
    assert np.array_equal(one, make(x[:3000], rate, **short))
    assert np.array_equal(one, results[0][:3000])


def test_the_parts_say_what_they_are():
    assert "built in four parts" in module.__doc__
    assert all(word in EFFECT.summary for word in ("waver", "ring", "echoes", "room"))
    assert [(p.name, p.low, p.high, p.default, p.strength, p.steady) for p in EFFECT.params][5:] == [
        ("waver", 0.0, 60.0, 0.0, True, False),
        ("pace", 0.1, 2.0, 0.5, False, True),
        ("echo", 0.0, 1.0, 0.0, True, False),
        ("gap", 50.0, 600.0, 250.0, False, False),
        ("repeats", 0.0, 0.8, 0.4, False, False),
        ("room", 0.0, 1.0, 0.0, True, False),
        ("decay", 0.5, 6.0, 2.5, False, False),
        ("damping", 0.0, 1.0, 0.5, False, False),
        ("follow", 0.0, 1.0, 0.0, False, False),
        ("build", 0.5, 10.0, 3.0, False, False),
        ("jump", 3.0, 20.0, 8.0, False, False),
        ("keep", 0.0, 1.0, 0.0, False, False),
    ]
    (use,) = load_profile(DISTORTION).sound
    # The test profile sets every parameter but the envelope's (AU-11), which it leaves at follow 0, and `keep` (AU-15),
    # which it leaves at 0.
    assert use.effect is EFFECT and set(use.curves) == {p.name for p in EFFECT.params} - {"follow", "build", "jump", "keep"}
