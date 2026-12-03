"""AU-17: `auditory-enhancement`, `orbit` and `pulse`, the three effects that change the clip's own sound.

For each: at its defaults (and at intensity 0) the samples are the input's, the very array; repeatable, and the size of a
piece changes no sample; under the caps through `render_sound`; and one or two checks of what it does. `orbit` makes a
mono clip two-channel, so `render_sound`, the command line's writer and `sensorium loudness` are checked with a mono clip.
The page is held to the Python in `web/tests/sound-enhancement-orbit-pulse.test.mjs`. Nobody listens to anything here.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.cli import main
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect, synth
from sensorium.sound.effects import auditory_enhancement, orbit, pulse
from sensorium.sound.guard import block_energies, channel_levels
from sensorium.sound.render import render_sound
from soundtools import check_held, make_aac_clip, plain_decode, sound_data, sound_use, streams

RATE = 48000
NAMES = ("auditory-enhancement", "orbit", "pulse")
PROFILES = {"auditory-enhancement": "enhancement", "orbit": "orbit", "pulse": "pulse"}


def run(name, samples, rate=RATE, **values):
    """The effect alone over `samples`, every parameter at its default unless given (a number held, or an array)."""
    cls = get_sound_effect(name)
    size = len(samples)
    full = {p.name: np.broadcast_to(np.asarray(values.get(p.name, p.default), dtype=np.float64), (size,)).copy() for p in cls.params}
    return cls(SoundContext(rate, samples.shape[1], np.random.default_rng(0))).apply(samples, full)


def profile(name):
    return load_profile(ROOT / "tests/profiles" / f"{PROFILES[name]}.json")


def db(ratio):
    return 20 * math.log10(ratio)


def level(x):
    return float(np.sqrt(np.mean(np.square(x))))


@pytest.mark.parametrize("name", NAMES)
def test_at_its_defaults_and_at_intensity_0_the_sound_is_the_very_input(name):
    samples = synth.noise(RATE, 0.5, channels=1)
    assert run(name, samples) is samples
    stereo = synth.sweep(RATE, 0.5, channels=2)
    result = render_sound(stereo, RATE, profile(name), 0.0)
    assert result.samples is stereo


@pytest.mark.parametrize("name", NAMES)
@pytest.mark.parametrize("channels", (1, 2))
def test_repeatable_and_the_size_of_a_piece_changes_no_sample(name, channels, monkeypatch):
    samples = synth.noise(RATE, 1.5, channels=channels)
    values = {"auditory-enhancement": {"amount": 1.0}, "orbit": {"orbit": 1.0, "turns": 0.5}, "pulse": {"pulse": 1.0, "pace": 7.0, "wah": 0.7}}[name]
    first = run(name, samples, **values)
    assert np.array_equal(first, run(name, samples, **values))
    module = {"auditory-enhancement": auditory_enhancement, "orbit": orbit, "pulse": pulse}[name]
    monkeypatch.setattr(module, "CHUNK", 1000)
    again = run(name, samples, **values)
    if name == "auditory-enhancement":
        # Its filters run a piece at a time in segments (`sensorium/sound/guard.py`, `_poles`): the same recurrence, to rounding.
        assert np.abs(first - again).max() < 1e-12
    else:
        assert np.array_equal(first, again)
    assert not np.array_equal(first[:, 0], samples[:, 0])


@pytest.mark.parametrize("name", NAMES)
@pytest.mark.parametrize("sound", ("tone", "sweep", "clicks", "noise"))
@pytest.mark.parametrize("channels", (1, 2))
def test_under_the_caps_of_the_input_at_the_top(name, sound, channels):
    samples = synth.SOUNDS[sound](RATE, channels=channels)
    result = render_sound(samples, RATE, profile(name), 1.0)
    check_held(result.samples, samples, RATE)


def test_the_presence_lift_is_6_db_at_4_khz_and_the_warmth_4_db_at_the_lowest_notes():
    def gain(hertz, **values):
        x = synth.tone(RATE, 1.0, hertz=hertz, amplitude=0.1)
        y = run("auditory-enhancement", x, amount=1.0, **values)
        return db(level(y[RATE // 2 :]) / level(x[RATE // 2 :]))

    assert gain(4000, warm=0.0) == pytest.approx(6.0, abs=0.05)
    assert 3.0 < gain(2000, warm=0.0) < 5.0 and 3.0 < gain(8000, warm=0.0) < 5.0
    assert gain(30, bright=0.0) == pytest.approx(4.0, abs=0.1)
    assert gain(250, bright=0.0) == pytest.approx(2.4, abs=0.3)
    # Nothing comes out quieter: both copies are added in phase or near it.
    for hertz in (60, 250, 700, 1500, 3000, 4000, 6000, 10000, 16000):
        assert gain(hertz) >= -0.01, hertz
    # Half the amount is half the lift in dB.
    x = synth.tone(RATE, 1.0, hertz=4000, amplitude=0.1)
    assert db(level(run("auditory-enhancement", x, amount=0.5, warm=0.0)[RATE // 2 :]) / level(x[RATE // 2 :])) == pytest.approx(3.0, abs=0.05)


def test_the_wider_image_lifts_the_side_by_6_db_keeps_the_middle_and_does_nothing_to_one_channel():
    x = synth.noise(RATE, 1.0, channels=2)
    y = run("auditory-enhancement", x, amount=1.0, bright=0.0, warm=0.0)
    assert np.allclose(y[:, 0] + y[:, 1], x[:, 0] + x[:, 1], atol=1e-12)
    assert db(level(y[:, 0] - y[:, 1]) / level(x[:, 0] - x[:, 1])) == pytest.approx(6.0, abs=1e-9)
    mono = synth.noise(RATE, 1.0, channels=1)
    assert np.allclose(run("auditory-enhancement", mono, amount=1.0, bright=0.0, warm=0.0), mono, atol=1e-15)


def test_the_presence_lift_does_nothing_where_8_khz_is_not_under_half_the_rate():
    assert auditory_enhancement.presence_coefficients(16000) is None
    assert auditory_enhancement.presence_coefficients(16001) is not None
    x = synth.tone(16000, 1.0, hertz=4000, amplitude=0.1)
    assert np.array_equal(run("auditory-enhancement", x, rate=16000, amount=1.0, warm=0.0), x)


def half_second_levels(y):
    """Each channel's level over each 0.05 seconds."""
    step = RATE // 20
    blocks = len(y) // step
    return np.sqrt(np.mean(np.square(y[: blocks * step].reshape(blocks, step, y.shape[1])), axis=1))


def test_orbit_swaps_the_ears_once_each_half_turn_on_a_steady_noise_and_makes_a_mono_clip_two_channel():
    seconds, turns = 8.0, 0.5
    x = synth.noise(RATE, seconds, channels=1)
    y = run("orbit", x, orbit=1.0, turns=turns)
    assert y.shape == (len(x), 2)
    levels = half_second_levels(y)
    louder = np.sign(levels[:, 1] - levels[:, 0])
    louder = louder[louder != 0]
    swaps = int(np.count_nonzero(np.diff(louder)))
    assert swaps == round(2 * turns * seconds) - 1  # it starts in the middle and swings right first: 8 half turns, 7 swaps between
    assert louder[0] > 0  # the right ear first
    # At the ends of a swing one ear has it all, 3 dB over the input, and the other almost none.
    assert db(levels[:, 1].max() / level(x)) == pytest.approx(3.0, abs=0.3)
    assert levels[:, 0].min() < 0.1 * level(x)
    # The far ear hears it up to 0.6 ms later: 28.8 samples at 48000. At the quarter turn the right is near and the left far.
    quarter = int(RATE / turns / 4)
    near, far = y[quarter - 200 : quarter + 200, 1], y[quarter - 200 : quarter + 200, 0]
    assert np.abs(far).max() < 0.05 * np.abs(near).max()


def test_orbit_keeps_each_channel_of_a_mono_clip_exactly_where_it_is_0_and_turns_never_jump_the_place():
    x = synth.noise(RATE, 2.0, channels=1)
    amount = np.where(np.arange(len(x)) < RATE, 0.0, 1.0)
    y = run("orbit", x, orbit=amount, turns=0.3)
    assert np.array_equal(y[:RATE, 0], x[:RATE, 0]) and np.array_equal(y[:RATE, 1], x[:RATE, 0])
    # A pace that quickens from 0.02 to 0.5 turns a second moves the place by no more than its own pace allows.
    pace = np.linspace(0.02, 0.5, len(x))
    ph, _ = orbit.phases(pace, RATE)
    assert np.diff(ph).max() <= 0.5 / RATE * (1 + 1e-9)


def test_pulse_beats_at_its_pace_on_a_steady_noise_and_is_never_louder():
    seconds = 4.0
    x = synth.noise(RATE, seconds, channels=2)
    for pace in (1.0, 4.0, 9.0):
        y = run("pulse", x, pulse=1.0, pace=pace)
        assert np.abs(y).max() <= np.abs(x).max()
        # The level over 20 ms, counted with a hysteresis: a trough is a fall under a tenth of the loudest after a rise over half.
        energy = block_energies(y, RATE).mean(axis=1)[: int(seconds * 200)]
        smooth = np.convolve(energy, np.ones(4) / 4, mode="same")
        top = smooth.max()
        troughs, loud = 0, True
        for e in smooth:
            if loud and e < 0.1 * top:
                troughs, loud = troughs + 1, False
            elif not loud and e > 0.5 * top:
                loud = True
        assert troughs == round(pace * seconds), (pace, troughs)


def test_a_quickening_pulse_never_steps_more_than_its_smooth_path_allows():
    # On a steady level the output is the gain itself. A pace that quickens from 1 to 20 a second over 3 seconds, as a
    # profile's curve can make it: the place follows the sum of the pace, so the gain's step from one sample to the next is
    # never more than pi * pulse * pace / rate, its slope at a steady pace. A place worked as pace times seconds would jump.
    size = 3 * RATE
    x = np.full((size, 1), 0.5)
    pace = np.linspace(1.0, 20.0, size)
    y = run("pulse", x, pulse=1.0, pace=pace)[:, 0] / 0.5
    steps = np.abs(np.diff(y))
    allowed = math.pi * pace[1:] / RATE
    assert np.all(steps <= allowed * (1 + 1e-6) + 1e-15)
    # And it starts at a crest.
    assert y[0] == 1.0


def test_the_wah_dulls_each_trough_and_leaves_each_crest_near_the_input():
    x = synth.noise(RATE, 2.0, channels=1)
    y = run("pulse", x, pulse=0.0, wah=1.0, pace=1.0)
    from sensorium.sound.guard import band_energies, high_band_coefficients

    high_in = band_energies(x, RATE, high_band_coefficients(RATE))[:, 0]
    high_out = band_energies(y, RATE, high_band_coefficients(RATE))[:, 0]
    crest = slice(195, 205)  # about 1 s: a crest at a pace of 1
    trough = slice(95, 105)  # about 0.5 s: a trough
    assert high_out[trough].mean() < 0.05 * high_in[trough].mean()
    # At a crest the low-pass is open at 8 kHz, which takes about 3.6 dB off this band: a crest keeps over 0.3 of its energy.
    assert high_out[crest].mean() > 0.3 * high_in[crest].mean()


def test_render_sound_lets_orbit_alone_widen_and_hands_two_channels_to_the_effects_after_it():
    mono = synth.noise(RATE, 1.0, channels=1)
    both = parse_profile(sound_data(sound_use("orbit", orbit=[[0, 0], [1, 1]]), sound_use("pulse", pulse=[[0, 0], [1, 1]], pace=[[0, 3], [1, 3]])))
    result = render_sound(mono, RATE, both, 1.0)
    assert result.samples.shape == (len(mono), 2)
    check_held(result.samples, mono, RATE)
    # The caps are the one channel's: each ear is held to it, and the louder ear at each end of a swing is turned down.
    assert result.channel_cap == result.cap and min(result.level_gain, result.peak_gain) < 1.0


def test_render_sound_still_refuses_an_effect_that_changes_the_channels_without_widening(monkeypatch):
    monkeypatch.setattr(orbit.Orbit, "widens", False)
    mono = synth.noise(RATE, 0.5, channels=1)
    with pytest.raises(ValueError, match="orbit changed the sound's shape"):
        render_sound(mono, RATE, profile("orbit"), 1.0)


def test_a_mono_clip_through_orbit_is_written_with_two_channels_and_measured_within_the_caps(tmp_path, capsys):
    clip = make_aac_clip(tmp_path / "mono.mp4", seconds=1.0, frames=24, fps=24)
    assert [s["channels"] for s in streams(clip) if s["codec_type"] == "audio"] == [1]
    out = tmp_path / "out.mkv"
    assert main(["render", str(clip), "-p", str(ROOT / "tests/profiles/orbit.json"), "-i", "1", "-o", str(out)]) == 0
    assert [s["channels"] for s in streams(out) if s["codec_type"] == "audio"] == [2]
    written = plain_decode(out)
    assert written.shape[1] == 2 and not np.array_equal(written[:, 0], written[:, 1])
    capsys.readouterr()
    assert main(["loudness", str(out), "--against", str(clip)]) == 0
