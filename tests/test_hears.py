"""FX-35: a picture parameter that follows the sound. The four features of the input's sound
(`sensorium/sound/features.py`), the profile's `hears`, the render that reads them at each frame's seconds, the command
line that reads the input's sound once for them, and `sensorium check`'s warning. The page is held to the Python by
`web/tests/hears.test.mjs`."""

import copy
import json
import re

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main
from sensorium.profile import FLASH_TABLE, ProfileError, hearing_warnings, load_profile, parse_profile
from sensorium.render import render
from sensorium.sound import synth as sounds
from sensorium.sound.features import FEATURES, SILENT, hearing, shaped

HEARS = ROOT / "tests/profiles/hears.json"


def _data():
    return json.loads(HEARS.read_text(encoding="utf8"))


def _click_at_two(rate):
    """Quiet noise with one click at 0 seconds and one at 2, 4 seconds long."""
    return sounds.clicks(rate, seconds=4.0, every=2.0, amplitude=0.8) + sounds.noise(rate, 4.0, amplitude=0.01)


@pytest.mark.parametrize("rate", [48000, 44100])
def test_onset_rises_over_0_9_within_30_ms_of_a_click_and_is_under_0_4_half_a_second_after(rate):
    heard = hearing(_click_at_two(rate), rate)
    near = [heard.at(2.0 + t / 1000)["onset"] for t in range(-30, 31)]
    assert max(near) > 0.9
    assert heard.at(2.5)["onset"] < 0.4
    assert heard.at(1.5)["onset"] < 0.4  # nothing rose before it


def test_every_feature_runs_from_0_to_1_and_answers_the_sound():
    rate = 48000
    quiet_then_loud = np.concatenate([sounds.noise(rate, 2.0, amplitude=0.01), sounds.noise(rate, 2.0, amplitude=0.3)])
    heard = hearing(quiet_then_loud, rate)
    for name in FEATURES:
        assert 0.0 <= heard.values[name].min() and heard.values[name].max() <= 1.0, name
    assert heard.at(1.0)["level"] < 0.1 and heard.at(3.0)["level"] > 0.9
    low_tone, high_tone = sounds.tone(rate, 2.0, hertz=100.0), sounds.tone(rate, 2.0, hertz=6000.0)
    bands = hearing(np.concatenate([low_tone, high_tone]), rate)
    assert bands.at(1.0)["low"] > 0.9 and bands.at(3.0)["low"] < 0.1
    assert bands.at(1.0)["high"] < 0.1 and bands.at(3.0)["high"] > 0.9


def test_a_clip_with_no_sound_and_silence_have_every_feature_at_0():
    assert SILENT.at(1.0) == dict.fromkeys(FEATURES, 0.0)
    assert hearing(np.zeros((0, 2)), 48000).at(0.5) == dict.fromkeys(FEATURES, 0.0)
    assert hearing(sounds.silence(48000, 2.0, channels=2), 48000).at(0.5) == dict.fromkeys(FEATURES, 0.0)
    # At a rate of 5000 or under there is no band over 2.5 kHz.
    assert hearing(sounds.noise(4000, 1.0), 4000).at(0.5)["high"] == 0.0


def test_a_frame_between_two_samples_takes_the_straight_line_between_them():
    heard = hearing(_click_at_two(48000), 48000)
    v = heard.values["onset"]
    k = 195
    assert heard.at(k * heard.step)["onset"] == pytest.approx(v[k])
    assert heard.at((k + 0.25) * heard.step)["onset"] == pytest.approx(0.75 * v[k] + 0.25 * v[k + 1])


def test_a_value_is_its_curve_plus_each_depth_times_its_feature_held_to_the_range():
    use = load_profile(HEARS).effects[0]  # vividness: curve 0 to 0.5, onset to 0.25, level to 0.3
    assert use.values(1.0, 0.0, None, None)["vividness"] == 0.5
    assert use.values(1.0, 0.0, None, {"level": 0.5, "onset": 1.0, "low": 0, "high": 0})["vividness"] == pytest.approx(0.5 + 0.25 + 0.15)
    assert use.values(0.5, 0.0, None, {"level": 0.0, "onset": 1.0, "low": 0, "high": 0})["vividness"] == pytest.approx(0.25 + 0.1)
    data = _data()
    data["effects"][0]["params"]["vividness"]["hears"][0]["depth"] = [[0, 0], [1, -2.0]]
    held = parse_profile(data).effects[0].values(1.0, 0.0, None, {"level": 0.0, "onset": 1.0, "low": 0, "high": 0})
    assert held["vividness"] == 0.0  # held to the bottom of the range, a depth below 0 allowed


def test_a_profile_without_hears_gives_the_same_values_whatever_is_heard():
    loud = dict.fromkeys(FEATURES, 1.0)
    for path in sorted((ROOT / "tests/profiles").glob("*.json")):
        profile = load_profile(path)
        if profile.hears:
            continue
        for use in profile.effects:
            for t in (0.0, 1.3, 7.0):
                assert use.values(0.7, t, 0.7, loud) == use.values(0.7, t, 0.7), path.name


@pytest.mark.parametrize(
    "change, says",
    [
        (lambda h: h[0].update(feature="treble"), "'treble' is not one of level, onset, low, high"),
        (lambda h: h.append(copy.deepcopy(h[0])), "3 entries; at most 2"),
        (lambda h: h[0].update(depth=[[0, 0.1], [1, 0.2]]), "a strength parameter's depth starts at 0"),
        (lambda h: h[0].update(depth=[[0, 0], [1, 2.5]]), "outside -2.0 to 2.0"),
        (lambda h: h[0].update(loud=1), "unknown key 'loud'"),
        (lambda h: h[0].pop("depth"), "missing key 'depth'"),
    ],
)
def test_a_hears_entry_that_does_not_hold_its_shape_is_refused_with_the_reason(change, says):
    data = _data()
    change(data["effects"][0]["params"]["vividness"]["hears"])
    with pytest.raises(ProfileError, match=re.escape(says)):
        parse_profile(data)


def test_a_steady_parameter_and_a_sound_parameter_hear_nothing():
    data = _data()
    data["effects"][1]["params"]["speed"] = {"curve": [[0, 0.3], [1, 0.3]], "hears": [{"feature": "level", "depth": [[0, 0], [1, 0.1]]}]}
    with pytest.raises(ProfileError, match="speed is steady"):
        parse_profile(data)
    data = _data()
    data["sound"] = [{"effect": "pulse", "standing": "guessed", "source": "a test", "params": {"pulse": {"curve": [[0, 0], [1, 0.5]], "hears": [{"feature": "level", "depth": [[0, 0], [1, 0.1]]}]}}}]
    with pytest.raises(ProfileError, match="only a picture parameter hears the sound"):
        parse_profile(data)


def test_intensity_0_with_a_loud_sound_is_the_input_unchanged():
    profile = load_profile(HEARS)
    heard = hearing(_click_at_two(48000)[: 48000], 48000)
    frames = synth.disc(frames=24)
    for out, frame in zip(render(frames, profile, 0.0, fps=24, hearing=heard), frames):
        assert np.array_equal(out, frame)


def test_a_render_that_hears_is_repeatable_and_follows_the_sound():
    profile = load_profile(HEARS)
    rate = 48000
    heard = hearing(np.concatenate([sounds.silence(rate, 0.5), sounds.noise(rate, 0.5, amplitude=0.3)]), rate)
    frames = synth.disc(frames=24, width=80, height=60)
    first = list(render(frames, profile, 0.8, fps=24, hearing=heard))
    again = list(render(frames, profile, 0.8, fps=24, hearing=heard))
    deaf = list(render(frames, profile, 0.8, fps=24))
    assert all(np.array_equal(a, b) for a, b in zip(first, again))
    # Silent half: the same as no sound. Loud half: the colour and the flow are stronger.
    assert all(np.array_equal(a, b) for a, b in zip(first[:9], deaf[:9]))
    assert all(not np.array_equal(a, b) for a, b in zip(first[14:], deaf[14:]))


def test_a_still_hears_nothing():
    profile = load_profile(HEARS)
    heard = hearing(sounds.noise(48000, 1.0, amplitude=0.3), 48000)
    (out,) = render([synth.scene()], profile, 0.8, hearing=heard)
    (deaf,) = render([synth.scene()], profile, 0.8)
    assert np.array_equal(out, deaf)


def test_the_command_line_reads_the_inputs_sound_for_a_profile_that_hears(tmp_path):
    rate = 48000
    frames = synth.disc(frames=24, width=64, height=48)
    loud = np.concatenate([sounds.silence(rate, 0.5, channels=2), sounds.noise(rate, 0.5, amplitude=0.3, channels=2)])
    with_sound, silent = tmp_path / "loud.mkv", tmp_path / "silent.mkv"
    io.write_video(with_sound, frames, 24, sound_samples=loud, sample_rate=rate)
    io.write_video(silent, frames, 24, sound_samples=np.zeros_like(loud), sample_rate=rate)
    outs = []
    for source in (with_sound, silent):
        out = tmp_path / f"{source.stem}-frames"  # a folder of PNG frames, which keeps every pixel
        assert main(["render", str(source), "-p", str(HEARS), "-i", "0.8", "-o", str(out)]) == 0
        outs.append([io.read_image(path) for path in io.frame_paths(out)])
    assert len(outs[0]) == len(outs[1]) == 24
    assert all(np.array_equal(a, b) for a, b in zip(outs[0][:9], outs[1][:9]))
    assert all(not np.array_equal(a, b) for a, b in zip(outs[0][14:], outs[1][14:]))


def test_check_warns_of_hears_on_an_effect_that_can_flash_or_on_brightness_and_not_otherwise(capsys):
    assert main(["check", str(HEARS)]) == 0
    err = capsys.readouterr().err
    assert "(drifting).amount hears the sound" in err and "colour-enhancement" not in err
    data = {
        "format": 1, "name": "x", "class": "test", "about": "a test",
        "effects": [{"effect": "contrast", "standing": "guessed", "source": "a test",
                     "params": {"amount": {"curve": [[0, 0], [1, 0.2]], "hears": [{"feature": "low", "depth": [[0, 0], [1, 0.2]]}]}}}],
    }
    assert len(hearing_warnings(parse_profile(data))) == 1
    data["effects"][0]["params"]["amount"] = [[0, 0], [1, 0.2]]
    assert hearing_warnings(parse_profile(data)) == []


def test_the_effects_that_can_flash_are_those_of_the_table_in_effects_md():
    text = (ROOT / "docs/EFFECTS.md").read_text(encoding="utf8")
    section = text.split("## Effects that can flash", 1)[1].split("\n## ", 1)[0]
    names = {m.group(1) for m in re.finditer(r"^\| `([a-z-]+)`", section, re.M)}
    assert names == set(FLASH_TABLE)


# ---- FX-56: a middle band, a slow level, and how a value follows the sound (a floor, a fall and a lag) ----

STEP_44100 = 2 * 220 / 44100  # the step at 44100: two of the guard's blocks of 220 samples, 0.009977 s


def _bands(rate):
    """Stretches of 100 Hz, 1 kHz and 6 kHz at equal level, 2 seconds each, one after another."""
    return np.concatenate([sounds.tone(rate, 2.0, hertz=hertz) for hertz in (100.0, 1000.0, 6000.0)])


@pytest.mark.parametrize("rate", [48000, 44100])
def test_middle_follows_the_sound_between_600_hz_and_2_5_khz(rate):
    heard = hearing(_bands(rate), rate)
    assert 0.0 <= heard.values["middle"].min() and heard.values["middle"].max() <= 1.0
    # Well inside each stretch, away from the 100 ms of smoothing at its edges.
    assert min(heard.at(t)["middle"] for t in np.arange(2.3, 3.7, 0.05)) >= 0.9
    assert max(heard.at(t)["middle"] for t in np.arange(0.3, 1.7, 0.05)) < 0.1
    # The 1 kHz stretch is the loudest in the middle band, louder than in the bands under 300 Hz and over 2.5 kHz.
    assert heard.at(3.0)["middle"] > heard.at(3.0)["low"] and heard.at(3.0)["middle"] > heard.at(3.0)["high"]


def test_middle_is_0_at_a_rate_of_5000_or_under_as_high_is():
    heard = hearing(sounds.noise(4000, 1.0), 4000)
    assert not heard.values["middle"].any() and heard.at(0.5)["middle"] == 0.0


def _tone_from_2_to_6(rate=48000):
    """14 seconds: silence, a tone from 2 to 6 seconds, silence."""
    return np.concatenate([sounds.silence(rate, 2.0), sounds.tone(rate, 4.0, hertz=440.0), sounds.silence(rate, 8.0)])


def test_slow_is_the_mean_of_level_over_the_10_seconds_before_and_rises_and_falls_with_a_long_tone():
    heard = hearing(_tone_from_2_to_6(), 48000)
    level, slow = heard.values["level"], heard.values["slow"]
    span = round(10.0 / heard.step)
    assert span == 1000
    # At every sample: the mean of the samples of `level` that end at it, the sample included, fewer at the start.
    for k in range(len(level)):
        assert abs(slow[k] - level[max(0, k - span + 1) : k + 1].mean()) <= 1e-12, k
    rising = [heard.at(t)["slow"] for t in (2.5, 3.5, 4.5, 5.5, 5.95)]
    assert all(b > a for a, b in zip(rising, rising[1:])), rising
    peak = slow.max()
    assert heard.at(10.0)["slow"] < peak - 0.1
    assert heard.at(1.5)["slow"] == 0.0  # nothing heard yet: from what came before only


def test_slow_at_44100_takes_the_rounded_number_of_samples():
    heard = hearing(_tone_from_2_to_6(44100), 44100)
    span = round(10.0 / heard.step)
    assert span == 1002
    level, slow = heard.values["level"], heard.values["slow"]
    for k in (0, 500, span - 1, span, span + 1, len(level) - 1):
        assert abs(slow[k] - level[max(0, k - span + 1) : k + 1].mean()) <= 1e-12, k


def _peak(length=200, at=50, value=1.0):
    series = np.zeros(length)
    series[at] = value
    return series


def _late(series, lag, step):
    """The series `lag` seconds late, by hand: the straight line at index `k - lag / step`, held at sample 0 below it."""
    k = np.arange(len(series))
    return np.interp(k - lag / step, k, series)


def _falling(series, fall, step):
    out = list(series)
    for k in range(1, len(out)):
        out[k] = max(out[k], out[k - 1] * np.exp(-step / fall))
    return np.array(out)


def test_lag_moves_a_peak_later_by_its_seconds():
    out = shaped(_peak(), 0.0, 0.0, 0.3, 0.01)
    assert abs(out[80] - 1.0) <= 1e-9
    assert np.abs(np.delete(out, 80)).max() <= 1e-9
    # At 44100 the lag is not a whole number of samples: the straight line the rule names.
    series = np.sin(np.arange(200) / 7.0) ** 2
    assert np.abs(shaped(series, 0.0, 0.0, 0.3, STEP_44100) - _late(series, 0.3, STEP_44100)).max() <= 1e-9
    assert shaped(series, 0.0, 0.0, 0.3, STEP_44100)[0] == series[0]  # held at sample 0


def test_fall_lets_a_peak_fall_by_exp_of_minus_the_seconds_over_fall():
    out = shaped(_peak(at=10), 0.0, 1.0, 0.0, 0.01)
    assert abs(out[110] - np.exp(-1.0)) <= 1e-9
    assert np.all(out[:10] == 0.0) and out[10] == 1.0
    series = np.sin(np.arange(200) / 7.0) ** 2
    assert np.abs(shaped(series, 0.0, 1.0, 0.0, STEP_44100) - _falling(series, 1.0, STEP_44100)).max() <= 1e-9


def test_floor_takes_sound_under_it_to_nothing():
    under = np.linspace(0.0, 0.5, 100)
    assert not shaped(under, 0.5, 0.0, 0.0, 0.01).any()
    assert shaped(np.array([0.2, 1.0, 0.75]), 0.5, 0.0, 0.0, 0.01).tolist() == [0.0, 1.0, 0.5]


@pytest.mark.parametrize("step", [0.01, STEP_44100])
def test_the_three_apply_in_the_order_floor_fall_lag(step):
    series = np.abs(np.sin(np.arange(300) / 5.0)) * np.linspace(0.2, 1.0, 300)
    floored = np.maximum((series - 0.3) / 0.7, 0.0)
    want = _late(_falling(floored, 0.4, step), 0.25, step)
    got = shaped(series, 0.3, 0.4, 0.25, step)
    assert np.abs(got - want).max() <= 1e-9
    # Another order gives other numbers, so the order is held by the line above.
    other = np.maximum((_falling(_late(series, 0.25, step), 0.4, step) - 0.3) / 0.7, 0.0)
    assert np.abs(got - other).max() > 1e-3


def test_none_of_the_three_is_the_series_itself_and_an_empty_series_stays_empty():
    series = np.sin(np.arange(50) / 3.0) ** 2
    assert np.array_equal(shaped(series, 0.0, 0.0, 0.0, 0.01), series)
    assert len(shaped(np.zeros(0), 0.5, 1.0, 0.3, 0.01)) == 0


def _shaping(**keys):
    """The test profile with the `onset` entry of vividness shaped by `keys`."""
    data = _data()
    data["effects"][0]["params"]["vividness"]["hears"][0].update(keys)
    return parse_profile(data)


def test_a_value_reads_its_entrys_shaped_series_under_its_key():
    profile = _shaping(lag=0.3, fall=1.0)
    entry = profile.effects[0].hears["vividness"][0]
    assert entry.key == "onset|0|1|0.3" and profile.effects[0].hears["vividness"][1].key == "level"
    heard = hearing(_click_at_two(48000), 48000)
    late = shaped(heard.values["onset"], 0.0, 1.0, 0.3, heard.step)
    for t in (0.5, 2.1, 2.35, 3.0):
        at = heard.at(t, profile)
        x = t / heard.step
        i = int(x)
        assert at[entry.key] == pytest.approx(late[i] + (late[i + 1] - late[i]) * (x - i), abs=1e-12)
        want = 0.4 + 0.19 * at[entry.key] + 0.24 * at["level"]  # vividness at 0.8: curve 0.4, onset depth 0.19, level depth 0.24
        assert profile.effects[0].values(0.8, t, None, at)["vividness"] == pytest.approx(min(want, 2.0), abs=1e-12)
    # The click at 2 seconds is answered 0.3 seconds late, and still holds 0.7 seconds after that.
    # (At 2.1 s it still holds the click at 0 s, fallen over 1.8 seconds: exp(-1.8), 0.165.)
    assert heard.at(2.1, profile)[entry.key] < 0.2 and heard.at(2.33, profile)[entry.key] > 0.9
    assert heard.at(3.0, profile)[entry.key] > 0.4 > heard.at(3.0)["onset"]
    # Worked out once for this sound and kept.
    assert heard.shapes[entry.key] is heard.shape("onset", 0.0, 1.0, 0.3)


def test_a_profile_whose_entries_do_not_shape_gives_the_same_values_with_and_without_itself():
    profile = load_profile(HEARS)
    heard = hearing(_click_at_two(48000), 48000)
    for t in np.arange(0.0, 4.0, 0.0371):
        assert heard.at(t, profile) == heard.at(t)
        for use in profile.effects:
            assert use.values(0.8, t, None, heard.at(t, profile)) == use.values(0.8, t, None, heard.at(t))


def test_no_sound_has_every_shaped_series_at_0():
    profile = _shaping(lag=0.3, fall=1.0, floor=0.2)
    key = profile.effects[0].hears["vividness"][0].key
    for heard in (SILENT, hearing(np.zeros((0, 2)), 48000), hearing(sounds.silence(48000, 2.0, channels=2), 48000)):
        at = heard.at(0.7, profile)
        assert at == {**dict.fromkeys(FEATURES, 0.0), key: 0.0}


def test_the_closed_lists_entries_are_shaped_too():
    data = _data()
    data["closed"] = {"effects": [copy.deepcopy(data["effects"][0])]}
    data["closed"]["effects"][0]["params"]["vividness"]["hears"][1].update(lag=0.2)
    profile = parse_profile(data)
    heard = hearing(_click_at_two(48000), 48000)
    assert "level|0|0|0.2" in heard.at(1.0, profile)


@pytest.mark.parametrize(
    "keys, says",
    [
        ({"lag": 0.6}, "vividness.hears[0].lag: must be a number of seconds from 0 to 0.5"),
        ({"fall": -1}, "vividness.hears[0].fall: must be a number of seconds from 0 to 3"),
        ({"floor": 1}, "vividness.hears[0].floor: must be a number from 0 to 0.9"),
        ({"lag": "0.3"}, "vividness.hears[0].lag: must be a number of seconds from 0 to 0.5"),
        ({"floor": True}, "vividness.hears[0].floor: must be a number from 0 to 0.9"),
        ({"attack": 0.1}, "vividness.hears[0]: unknown key 'attack'"),
    ],
)
def test_a_shaping_key_out_of_its_range_not_a_number_or_unknown_is_refused(keys, says):
    with pytest.raises(ProfileError, match=re.escape(says)):
        _shaping(**keys)


def test_each_end_of_each_range_is_allowed():
    for keys in ({"floor": 0, "fall": 0, "lag": 0}, {"floor": 0.9, "fall": 3, "lag": 0.5}):
        entry = _shaping(**keys).effects[0].hears["vividness"][0]
        assert entry.shaping and (entry.floor, entry.fall, entry.lag) == (keys["floor"], keys["fall"], keys["lag"])


@pytest.mark.parametrize("keys", [{}, {"lag": 0.3, "fall": 1.0, "floor": 0.2}])
def test_intensity_0_with_a_loud_sound_is_the_input_unchanged_also_when_the_entries_shape(keys):
    data = _data()
    for use in data["effects"]:
        for entry in next(iter(p for p in use["params"].values() if isinstance(p, dict)))["hears"]:
            entry.update(keys)
    profile = parse_profile(data)
    heard = hearing(_click_at_two(48000)[:48000], 48000)
    frames = synth.disc(frames=24)
    for out, frame in zip(render(frames, profile, 0.0, fps=24, hearing=heard), frames):
        assert np.array_equal(out, frame)


def test_a_render_that_shapes_is_repeatable_and_answers_later_than_one_that_does_not():
    rate = 48000
    heard = hearing(np.concatenate([sounds.silence(rate, 0.5), sounds.noise(rate, 0.5, amplitude=0.3)]), rate)
    frames = synth.disc(frames=24, width=80, height=60)
    data = _data()
    for use in data["effects"]:
        for entry in next(iter(p for p in use["params"].values() if isinstance(p, dict)))["hears"]:
            entry.update(lag=0.25)
    late = parse_profile(data)
    first = list(render(frames, late, 0.8, fps=24, hearing=heard))
    again = list(render(frames, late, 0.8, fps=24, hearing=heard))
    at_once = list(render(frames, load_profile(HEARS), 0.8, fps=24, hearing=heard))
    deaf = list(render(frames, late, 0.8, fps=24))
    assert all(np.array_equal(a, b) for a, b in zip(first, again))
    # The sound comes in at 0.5 s (frame 12): answered at once without a lag, and only from about 0.75 s (frame 18) with one.
    assert all(np.array_equal(a, b) for a, b in zip(first[:17], deaf[:17]))
    assert not all(np.array_equal(a, b) for a, b in zip(at_once[12:17], deaf[12:17]))
    assert all(not np.array_equal(a, b) for a, b in zip(first[19:], deaf[19:]))
