"""Auditory suppression (AU-03), the first real sound effect: `sensorium/sound/effects/auditory_suppression.py`.

It takes the high notes out of a sound and turns it down. The tests hand it one array for each parameter, as
`render_sound` does, and check the figures the order gives (a tone's size through the filter, the reference's 4 dB,
that no sample gets larger), then the effect under the loudness guard through `tests/profiles/muffled.json`, and
last the command line. **Nobody listens to anything here:** the clips stay in the tests' temporary folders and no
sound is played or sent.

The tests of `tests/test_sound_effects.py` find the effect by themselves. The hashes of what it makes are in
`tests/test_sound_golden.py`.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import auditory_suppression as module
from sensorium.sound.guard import channel_levels, window_levels
from sensorium.sound.render import render_sound
from soundtools import packet_hash, sound_data, sound_use, streams, written_24

EFFECT = get_sound_effect("auditory-suppression")
MUFFLED = ROOT / "tests/profiles/muffled.json"
RATES = (44100, 48000)
SOUNDS = ("tone", "sweep", "clicks", "noise")


def make(samples, rate, *, muffling=0.0, quieting=0.0, cutoff=1500.0):
    """The effect's result for plain numbers (or arrays with one value for each sample) as its parameters."""

    def full(value):
        return np.broadcast_to(np.asarray(value, dtype=np.float64), (len(samples),)).copy()

    values = {"muffling": full(muffling), "quieting": full(quieting), "cutoff": full(cutoff), "blinks": full(0.0), "dip": full(0.0)}
    return EFFECT(SoundContext(rate, samples.shape[1], np.random.default_rng(0))).apply(samples, values)


def size_of(y, hertz, rate):
    """The size of the tone of `hertz` in the second half of `y` (one channel), over 0.25, the amplitude of the test
    tone: its mean after a multiplication by the opposite turn, twice the size."""
    n = np.arange(len(y))[len(y) // 2 :]
    return 2.0 * abs(np.mean(y[len(y) // 2 :] * np.exp(-2j * math.pi * hertz * n / rate))) / 0.25


def filter_size(hertz, rate, cutoff, muffling):
    """What the order says a tone's size should be: `abs((1 - m) + m * h * h)`, with `h` the one-pole filter's gain."""
    a = 1.0 - math.exp(-2.0 * math.pi * cutoff / rate)
    w = 2.0 * math.pi * hertz / rate
    h = a / (1.0 - (1.0 - a) * np.exp(-1j * w))
    return abs((1.0 - muffling) + muffling * h * h)


def tone(rate, hertz, seconds=2.0, channels=1):
    return sounds.tone(rate, seconds, hertz, 0.25, channels)


# --- the filter's figures ----------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("muffling", [0.5, 1.0])
@pytest.mark.parametrize("hertz", [250, 1000, 4000])
def test_a_known_tone_in_gives_a_known_tone_out(rate, muffling, hertz):
    y = make(tone(rate, hertz), rate, muffling=muffling, cutoff=1000.0)
    made = size_of(y[:, 0], hertz, rate)
    expected = filter_size(hertz, rate, 1000.0, muffling)
    assert made == pytest.approx(expected, rel=1e-4), (rate, muffling, hertz, made, expected)


def test_the_sizes_the_order_measured_at_48000():
    y = make(tone(48000, 1000), 48000, muffling=1.0, cutoff=1000.0)
    assert size_of(y[:, 0], 1000, 48000) == pytest.approx(0.500714, abs=5e-7)
    y = make(tone(48000, 4000), 48000, muffling=1.0, cutoff=1000.0)
    assert size_of(y[:, 0], 4000, 48000) == pytest.approx(0.060185, abs=5e-7)
    y = make(tone(48000, 1000), 48000, muffling=0.5, cutoff=1000.0)
    assert size_of(y[:, 0], 1000, 48000) == pytest.approx(0.587067, abs=5e-7)


def test_the_cutoff_is_6_db_down_and_3_db_down_at_about_0_64_times_it():
    # The words of the effect's text and of docs/SOUND.md: said exactly.
    rate, cutoff = 48000, 1000.0
    at_cutoff = size_of(make(tone(rate, 1000), rate, muffling=1.0, cutoff=cutoff)[:, 0], 1000, rate)
    assert 20 * math.log10(at_cutoff) == pytest.approx(-6.0, abs=0.07)
    near = size_of(make(tone(rate, 640), rate, muffling=1.0, cutoff=cutoff)[:, 0], 640, rate)
    assert 20 * math.log10(near) == pytest.approx(-3.0, abs=0.07)
    # 12 dB for each doubling, well above the corner (tones of 10 and 20 times a cutoff of 200, far from half the rate).
    ten = size_of(make(tone(rate, 2000), rate, muffling=1.0, cutoff=200.0)[:, 0], 2000, rate)
    twenty = size_of(make(tone(rate, 4000), rate, muffling=1.0, cutoff=200.0)[:, 0], 4000, rate)
    assert 20 * math.log10(ten / twenty) == pytest.approx(12.0, abs=0.3)


def test_turning_down_is_exact():
    for rate in RATES:
        for name in SOUNDS:
            x = getattr(sounds, name)(rate, 0.5, channels=2)
            assert np.array_equal(make(x, rate, muffling=0.0, quieting=0.5), x * 0.5), (rate, name)


def test_the_references_4_db():
    for rate in RATES:
        x = tone(rate, 440.0, seconds=1.0, channels=2)
        y = make(x, rate, muffling=0.0, quieting=0.369)
        change = 20 * math.log10(window_levels(y, rate).max() / window_levels(x, rate).max())
        assert change == pytest.approx(-4.0, abs=0.01), (rate, change)


@pytest.mark.parametrize("cutoff", [200, 1000, 4000, 8000])
def test_two_sample_rates_agree_to_a_fifth_of_a_decibel(cutoff):
    for hertz in (100, 440, 1000, 4000, 8000):
        sizes = [size_of(make(tone(rate, hertz), rate, muffling=1.0, cutoff=cutoff)[:, 0], hertz, rate) for rate in RATES]
        assert abs(20 * math.log10(sizes[1] / sizes[0])) <= 0.2, (cutoff, hertz, sizes)


@pytest.mark.parametrize("name", ["noise", "clicks", "sweep"])
@pytest.mark.parametrize("muffling", [0.25, 0.5, 1.0])
@pytest.mark.parametrize("cutoff", [200, 1500, 8000])
@pytest.mark.parametrize("quieting", [0.0, 0.5])
def test_it_never_makes_a_sample_larger(name, muffling, cutoff, quieting):
    x = getattr(sounds, name)(48000, 1.0, channels=2)
    y = make(x, 48000, muffling=muffling, cutoff=cutoff, quieting=quieting)
    # The relative allowance is for rounding in the mix.
    assert np.abs(y).max() <= np.abs(x).max() * (1 + 1e-12), (name, muffling, cutoff, quieting)


@pytest.mark.parametrize("muffling, quieting, cutoff", [(1.0, 0.0, 200.0), (0.3, 0.7, 4000.0), (1.0, 1.0, 8000.0), (0.0, 0.5, 1500.0)])
def test_silence_stays_silence(muffling, quieting, cutoff):
    zeros = np.zeros((9000, 2))
    y = make(zeros, 44100, muffling=muffling, quieting=quieting, cutoff=cutoff)
    assert y.shape == zeros.shape and not y.any() and np.isfinite(y).all()


def test_the_values_are_read_at_each_sample():
    x = sounds.noise(48000, 1.0, 0.25, 1)
    half = len(x) // 2
    muffling = np.concatenate([np.zeros(half), np.ones(len(x) - half)])
    y = make(x, 48000, muffling=muffling, cutoff=1000.0)
    assert np.array_equal(y[:half], x[:half])
    assert not np.array_equal(y[half:], x[half:])
    assert np.abs(y[half:]).mean() < np.abs(x[half:]).mean() * 0.7
    # Quieting is read at each sample too: the first half is turned down and the second is not.
    quieting = np.concatenate([np.full(half, 0.5), np.zeros(len(x) - half)])
    z = make(x, 48000, quieting=quieting)
    assert np.array_equal(z[:half], x[:half] * 0.5) and np.array_equal(z[half:], x[half:])
    # And so is the cutoff: where it rises, more of the high notes come through.
    wide = np.concatenate([np.full(half, 200.0), np.full(len(x) - half, 8000.0)])
    w = make(x, 48000, muffling=1.0, cutoff=wide)
    assert np.abs(w[half:]).mean() > np.abs(w[:half]).mean() * 3


def test_the_size_of_a_piece_changes_nothing(monkeypatch):
    rate = 48000
    x = sounds.noise(rate, 3.0, 0.25, 2)
    n = len(x)
    along = np.linspace(0.0, 1.0, n)
    values = {"muffling": 0.2 + 0.8 * along, "quieting": 0.4 * along, "cutoff": 200.0 + 7800.0 * (1.0 - along) ** 2}
    results = []
    for chunk in (1000, 65536):
        monkeypatch.setattr(module, "CHUNK", chunk)
        pieces = []
        real = module._filter
        monkeypatch.setattr(module, "_filter", lambda *args: pieces.append(len(args[0])) or real(*args))
        results.append(make(x, rate, **values))
        monkeypatch.setattr(module, "_filter", real)
        # The size that is set is the size that is used: pieces of `chunk` samples, the last one the rest, for each channel.
        lengths = [chunk] * (n // chunk) + [n % chunk] * (n % chunk > 0)
        assert pieces == [length for length in lengths for _ in range(2)], (chunk, pieces[:3])
    assert np.array_equal(results[0], results[1])
    # The piece is read when the effect is called, so a piece of one sample gives the same too.
    monkeypatch.setattr(module, "CHUNK", 1)
    short = x[:300]
    one = make(short, rate, **{key: value[:300] for key, value in values.items()})
    monkeypatch.setattr(module, "CHUNK", 65536)
    assert np.array_equal(one, make(short, rate, **{key: value[:300] for key, value in values.items()}))


def test_each_channel_of_a_two_channel_result_is_the_result_for_that_channel_alone():
    rate = 44100
    x = sounds.noise(rate, 1.0, 0.25, 2)
    along = np.linspace(0.0, 1.0, len(x))
    values = {"muffling": along, "quieting": 0.3 * along, "cutoff": 8000.0 - 6000.0 * along}
    both = make(x, rate, **values)
    for c in (0, 1):
        assert np.array_equal(both[:, [c]], make(x[:, [c]], rate, **values)), c


def test_it_returns_the_very_array_it_is_given_when_it_is_off():
    x = sounds.noise(48000, 0.2, 0.25, 2)
    assert make(x, 48000) is x
    assert make(x, 48000, cutoff=300.0) is x  # a character parameter alone switches nothing on
    assert make(x, 48000, muffling=0.01) is not x


def test_the_result_is_float64_of_the_same_shape_and_the_input_is_not_written_into():
    x = sounds.noise(48000, 0.3, 0.25, 2)
    before = x.copy()
    y = make(x, 48000, muffling=1.0, quieting=0.2)
    assert y.dtype == np.float64 and y.shape == x.shape and np.array_equal(x, before)


# --- under the loudness guard --------------------------------------------------------------------------------------


def muffled_clip(name, rate, channels=2):
    return getattr(sounds, name)(rate, channels=channels)


def parts_of_the_input(x, rate):
    return window_levels(x, rate).max(), channel_levels(x, rate).max(), np.abs(x).max()


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("name", SOUNDS)
@pytest.mark.parametrize("intensity, bound", [(0.5, 0.76), (1.0, 0.49)])
def test_under_the_guard_with_room_to_spare(name, rate, intensity, bound):
    profile = load_profile(MUFFLED)
    x = muffled_clip(name, rate)
    result = render_sound(x, rate, profile, intensity)
    window, channel, _ = parts_of_the_input(x, rate)
    said = f"{name} {rate} {intensity}: gains {result.level_gain} and {result.peak_gain}, not finite {result.not_finite}"
    assert result.not_finite == 0 and result.level_gain == 1.0 and result.peak_gain == 1.0, said
    assert window_levels(result.samples, rate).max() <= bound * window, said
    assert channel_levels(result.samples, rate).max() <= bound * channel, said


def high_cut_alone():
    """The measurement's second profile: `muffling` alone, rising with intensity, at 8000 Hz."""
    return parse_profile(
        sound_data(sound_use("auditory-suppression", muffling=[[0, 0], [1, 1]], cutoff=[[0, 8000], [1, 8000]]))
    )


@pytest.mark.parametrize("rate", RATES)
@pytest.mark.parametrize("name", SOUNDS)
@pytest.mark.parametrize("intensity", [0.01, 1.0])
def test_under_the_guard_with_almost_no_room(name, rate, intensity):
    x = muffled_clip(name, rate)
    result = render_sound(x, rate, high_cut_alone(), intensity)
    said = f"{name} {rate} {intensity}: level_gain {result.level_gain}, peak_gain {result.peak_gain}"
    assert result.not_finite == 0 and result.level_gain >= 0.999 and result.peak_gain >= 0.999, said


def test_intensity_0_through_muffled_gives_the_samples_back_the_same_object():
    x = sounds.noise(48000, 0.5, 0.25, 2)
    result = render_sound(x, 48000, load_profile(MUFFLED), 0.0)
    assert result.samples is x and result.level_gain == 1.0 and result.peak_gain == 1.0


def band_db(x, y, rate, low, high):
    """The summed power of the first channel's whole spectrum between `low` and `high` hertz, of `y` in decibels against
    the same sum for `x`."""
    bins = np.fft.rfftfreq(len(x), 1.0 / rate)
    inside = (bins >= low) & (bins < high)
    power = lambda s: np.sum(np.abs(np.fft.rfft(s[:, 0])[inside]) ** 2)  # noqa: E731
    return 10 * math.log10(power(y) / power(x))


def test_noise_loses_less_below_500_hertz_than_above_2000():
    rate = 48000
    x = sounds.noise(rate, 1.0, 0.25, 2)
    y = render_sound(x, rate, load_profile(MUFFLED), 1.0).samples
    low, middle, high = band_db(x, y, rate, 0, 500), band_db(x, y, rate, 500, 2000), band_db(x, y, rate, 2000, rate / 2 + 1)
    assert high <= -20.0, (low, middle, high)
    assert low >= -9.0, (low, middle, high)
    assert high < middle < low


# --- the profile and the list --------------------------------------------------------------------------------------


def test_the_test_profile_goes_through_both_paths():
    profile = load_profile(MUFFLED)
    assert profile.drug_class == "test" and profile.name == "muffled"
    assert [use.effect.name for use in profile.effects] == ["colour-suppression"]
    (use,) = profile.sound
    assert use.effect is EFFECT and set(use.curves) == {"muffling", "quieting", "cutoff"}
    assert use.values(1.0) == {"muffling": 0.9, "quieting": 0.5, "cutoff": 800.0, "blinks": 0.0, "dip": 0.0}
    assert use.values(0.0) == {"muffling": 0.0, "quieting": 0.0, "cutoff": 3000.0, "blinks": 0.0, "dip": 0.0}


def test_effects_sound_lists_the_effect_and_its_three_parameters_and_check_counts_it(capsys):
    assert main(["effects", "--sound"]) == 0
    text = capsys.readouterr().out
    assert [line for line in text.splitlines() if line and not line.startswith(" ")] == [
        "auditory-distortion",
        "auditory-enhancement",
        "auditory-hallucination",
        "auditory-misinterpretation",
        "auditory-suppression",
        "heartbeat",
        "knocks",
        "orbit",
        "pulse",
        "static",
        "tinnitus",
    ]
    for name in ("muffling", "quieting", "cutoff", "blinks", "dip"):
        assert f"  {name}: " in text
    assert main(["check", str(MUFFLED)]) == 0
    assert "(test, 1 effects, 1 sound effects)" in capsys.readouterr().out


def test_the_effect_says_what_it_is_built_to_and_what_it_leaves_out():
    assert EFFECT.describes() == "https://effectindex.com/effects/auditory-suppression"
    assert EFFECT.summary == "Takes out the high notes and turns the sound down."
    by_name = {p.name: p for p in EFFECT.params}
    assert [(p.name, p.low, p.high, p.default, p.strength, p.steady) for p in EFFECT.params] == [
        ("muffling", 0.0, 1.0, 0.0, True, False),
        ("quieting", 0.0, 1.0, 0.0, True, False),
        ("cutoff", 200.0, 8000.0, 1500.0, False, False),
        ("blinks", 0.0, 1.0, 0.0, True, False),
        ("dip", 0.0, 1.0, 0.0, True, False),
    ]
    assert "0.75 12 dB" in by_name["dip"].does and "no `blinks` effect" in by_name["blinks"].does
    assert "6 dB down at this frequency" in by_name["cutoff"].does and "12 dB for each doubling" in by_name["cutoff"].does
    assert "0.369" in by_name["quieting"].does
    text = module.__doc__
    assert "adds no echo and no room" in text and "A steeper cut is not built yet" in text and "not built yet" in text


# --- the command line ----------------------------------------------------------------------------------------------


def make_input(path, rate=48000, frames=24):
    """The `disc` frames with a stereo sweep, cut to the picture's length, as `.mkv`."""
    io.write_video(path, synth.disc(frames=frames), 24, sound_samples=sounds.sweep(rate, 2.0, channels=2), sample_rate=rate)
    return path


def render(source, target, intensity="1"):
    return main(["render", str(source), "-o", str(target), "-p", str(MUFFLED), "-i", intensity])


def test_through_the_command_to_mkv_the_output_is_what_render_sound_gives(tmp_path, capsys):
    source = make_input(tmp_path / "in.mkv")
    target = tmp_path / "out.mkv"
    assert render(source, target) == 0
    said = capsys.readouterr()
    assert "the sound of the input was changed by the profile (auditory-suppression) and encoded as flac" in said.out
    assert "loudness guard turned the sound down" not in said.out and said.err == ""
    heard = io.read_sound(source)
    assert len(heard.samples) == 48000  # two seconds of sweep, cut to the picture's one
    expected = render_sound(heard.samples, heard.rate, load_profile(MUFFLED), 1.0).samples
    assert not np.array_equal(expected, heard.samples)
    assert np.array_equal(io.read_sound(target).samples, written_24(expected))
    assert main(["loudness", str(target), "--against", str(source)]) == 0
    assert "within the caps of the input" in capsys.readouterr().out


def test_through_the_command_to_mp4_the_line_names_aac_and_the_loudness_check_passes(tmp_path, capsys):
    source = make_input(tmp_path / "in.mkv")
    target = tmp_path / "out.mp4"
    assert render(source, target) == 0
    said = capsys.readouterr().out
    assert "(auditory-suppression) and encoded as aac, 0.25 dB down" in said
    assert "the largest single sample is not" in said
    assert [s["codec_name"] for s in streams(target) if s["codec_type"] == "audio"] == ["aac"]
    assert main(["loudness", str(target), "--against", str(source)]) == 0
    assert "within the caps of the input" in capsys.readouterr().out


def test_at_intensity_0_the_sound_is_carried_packet_for_packet(tmp_path, capsys):
    source = make_input(tmp_path / "in.mkv")
    target = tmp_path / "out.mkv"
    assert render(source, target, "0") == 0
    assert "was changed by the profile" not in capsys.readouterr().out
    assert packet_hash(target) == packet_hash(source)


# --- AU-13: the sound follows the picture's blinks -------------------------------------------------------------------

def blink_profile(blinks=(0.9,), dip=(0.75,), *, with_blinks=True, closed=1.0):
    """A test profile: the picture's blinks closing fully about every 2 seconds, and auditory-suppression with only
    `blinks` and `dip` set (no steady muffling or quieting), both reaching their value at intensity 1."""
    effects = []
    if with_blinks:
        effects.append({"effect": "colour-enhancement", "standing": "guessed", "source": "x", "params": {}})
        effects.append(
            {
                "effect": "blinks",
                "standing": "guessed",
                "source": "x",
                "params": {"closed": [[0, 0], [1, closed]], "every": [[0, 2.0]], "close": [[0, 0.3]], "shut": [[0, 0.3]]},
            }
        )
    params = {"blinks": [[0, 0], [1, blinks[0]]], "dip": [[0, 0], [1, dip[0]]], "cutoff": [[0, 800.0]]}
    return parse_profile(sound_data(sound_use("auditory-suppression", **params), effects=effects))


def picture_closed(profile, intensity, times, seed):
    """The picture's own blinks: closedness_at times closed at each time, from the instance `render` makes."""
    from sensorium.effects import Context
    from sensorium.render import effect_stream

    place = [i for i, use in enumerate(profile.effects) if use.effect.name == "blinks"][0]
    use = profile.effects[place]
    instance = use.effect(Context(64, 36, 30.0, np.random.default_rng(effect_stream(seed, place, "blinks"))))
    out = []
    for t in times:
        values = use.values(intensity, float(t), intensity)
        out.append(instance.closedness_at(float(t), values) * values["closed"])
    return np.array(out)


@pytest.mark.parametrize("seed", [0, 7])
@pytest.mark.parametrize("profile_path", [None, "docs/drafts/deliriants-16.json"])
def test_the_sounds_closedness_at_each_frame_is_the_pictures(seed, profile_path):
    from sensorium.effects.blinks import view_closed

    profile = blink_profile() if profile_path is None else load_profile(ROOT / profile_path)
    rate, fps, seconds = 48000, 30, 20.0
    frames = np.arange(int(seconds * fps)) / fps
    for intensity in (0.6, 1.0):
        expected = picture_closed(profile, intensity, frames, seed)
        assert (expected > 0.5 * expected.max()).sum() > 5, "the clip has blinks in it"
        view = view_closed(profile, intensity, np.arange(int(seconds * rate)) / rate, seed=seed)
        at_frames = view[(frames * rate).round().astype(int)]
        assert np.array_equal(at_frames, expected), f"largest difference {np.abs(at_frames - expected).max()}"


def test_the_sound_dulls_and_dips_while_the_view_is_closed_and_is_the_input_while_it_is_open():
    from sensorium.effects.blinks import view_closed

    rate = 48000
    samples = sounds.SOUNDS["noise"](rate, seconds=6.0, channels=2)
    profile = blink_profile()
    out = render_sound(samples, rate, profile, 1.0).samples
    view = view_closed(profile, 1.0, np.arange(len(samples)) / rate)
    open_ = view == 0.0
    assert open_.any() and (view == 1.0).any()
    # Where the view has been open for a while, the filter's memory of a blink has gone: the samples are the input's.
    settled = np.convolve(~open_, np.ones(rate // 10), mode="full")[: len(view)] == 0
    assert settled.sum() > rate and np.array_equal(out[settled], samples[settled])
    # Fully closed: 12 dB down at dip 0.75, and duller, so below 12 dB.
    shut = view == 1.0
    ratio = math.sqrt(np.mean(out[shut] ** 2) / np.mean(samples[shut] ** 2))
    assert ratio < 10 ** (-12 / 20)


def test_no_blinks_effect_or_intensity_0_leaves_the_sound_unchanged():
    rate = 48000
    samples = sounds.SOUNDS["noise"](rate, seconds=3.0, channels=2)
    without = render_sound(samples, rate, blink_profile(with_blinks=False), 1.0)
    assert np.array_equal(without.samples, samples)
    zero = render_sound(samples, rate, blink_profile(), 0.0)
    assert zero.samples is samples
    # The blinks closed 0: open throughout, so unchanged too.
    assert np.array_equal(render_sound(samples, rate, blink_profile(closed=0.0), 1.0).samples, samples)


@pytest.mark.parametrize("name", SOUNDS)
def test_blinks_and_dip_stay_under_the_caps_and_make_no_sample_larger(name):
    rate = 44100
    samples = sounds.SOUNDS[name](rate, seconds=5.0, channels=2)
    result = render_sound(samples, rate, blink_profile(blinks=(1.0,), dip=(1.0,)), 1.0)
    assert np.abs(result.samples).max() <= np.abs(samples).max()
    assert window_levels(result.samples, rate).max() <= result.cap * (1 + 1e-12)
    assert channel_levels(result.samples, rate).max() <= result.channel_cap * (1 + 1e-12)


def test_with_a_rise_the_sounds_closed_follows_it():
    from sensorium.effects.blinks import view_closed

    profile = blink_profile()
    rate, rise = 8000, 10.0
    times = np.arange(0, 12 * rate) / rate
    plain = view_closed(profile, 1.0, times)
    rising = view_closed(profile, 1.0, times, rise=rise)
    early = times < 2.0
    assert rising[early].max() < 0.2 * plain[early].max()
    assert np.array_equal(rising[times > rise + 0.01], plain[times > rise + 0.01])


def test_with_a_fall_the_sounds_closed_follows_it():
    from sensorium.effects.blinks import view_closed

    profile = blink_profile()
    rate, fall, length = 8000, 4.0, 12.0
    times = np.arange(0, int(length * rate)) / rate
    plain = view_closed(profile, 1.0, times)
    falling = view_closed(profile, 1.0, times, fall=fall, length=length)
    assert plain[times > length - fall].max() > 0.5, "the view closes in the fall, so the check below proves something"
    late = times > length - 1.0  # s(1 / 4) is 0.16: the closing is held under that
    assert np.all(falling[late] <= 0.16 * plain[late] + 1e-9)
    assert np.all(falling <= plain + 1e-12)
    assert np.array_equal(falling[times < length - fall - 0.01], plain[times < length - fall - 0.01])


def test_blinks_and_dip_stay_under_the_levelled_sounds_caps():
    """AU-16 levels a quiet clip before the effects (`--level`), and the caps are then the levelled sound's: the dips
    stay under them, and fully closed the levelled sound is more than 12 dB down at `dip` 0.75."""
    from sensorium.effects.blinks import view_closed
    from sensorium.sound.guard import level

    rate = 44100
    quiet = sounds.SOUNDS["noise"](rate, seconds=5.0, channels=2) * 0.02
    levelled, gain = level(quiet, rate)
    assert gain > 1.0
    profile = blink_profile()
    result = render_sound(levelled, rate, profile, 1.0)
    assert window_levels(result.samples, rate).max() <= result.cap * (1 + 1e-12)
    assert channel_levels(result.samples, rate).max() <= result.channel_cap * (1 + 1e-12)
    shut = view_closed(profile, 1.0, np.arange(len(levelled)) / rate) == 1.0
    ratio = math.sqrt(np.mean(result.samples[shut] ** 2) / np.mean(levelled[shut] ** 2))
    assert ratio < 10 ** (-12 / 20)
