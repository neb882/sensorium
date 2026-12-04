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
from sensorium.sound.features import FEATURES, SILENT, hearing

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
