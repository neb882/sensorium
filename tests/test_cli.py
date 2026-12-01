"""The command line, run as a person would run it."""

import numpy as np

from conftest import ROOT
from sensorium import io, synth
from sensorium.cli import main
from sensorium.profile import load_profile
from sensorium.render import render

EXAMPLE = str(ROOT / "tests/profiles/example.json")


def test_render_writes_what_the_library_renders(tmp_path, capsys):
    source, target = tmp_path / "in.png", tmp_path / "out.png"
    assert main(["synth", "scene", str(source)]) == 0
    assert np.array_equal(io.read_image(source), synth.scene())
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "0.5", "--seed", "4"]) == 0
    (expected,) = render([synth.scene()], load_profile(EXAMPLE), 0.5, seed=4)
    assert np.array_equal(io.read_image(target), expected)


def test_a_folder_of_frames_is_rendered_frame_by_frame_and_needs_a_frame_rate(tmp_path, capsys):
    source, target = tmp_path / "clip", tmp_path / "out"
    assert main(["synth", "disc", str(source)]) == 0
    try:
        main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1"])
        raise AssertionError("a clip rendered without --fps")
    except SystemExit as stop:
        assert "--fps" in str(stop)
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24"]) == 0
    expected = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24))
    written = io.frame_paths(target)
    assert [p.name for p in written] == [p.name for p in io.frame_paths(source)]
    assert all(np.array_equal(io.read_image(p), e) for p, e in zip(written, expected))


def test_a_picture_with_transparency_or_a_palette_is_read_as_plain_rgb(tmp_path):
    from PIL import Image

    Image.fromarray(synth.chart()).convert("RGBA").save(tmp_path / "a.png")
    assert np.array_equal(io.read_image(tmp_path / "a.png"), synth.chart())
    Image.new("P", (3, 2)).save(tmp_path / "p.png")
    assert io.read_image(tmp_path / "p.png").shape == (2, 3, 3)


def test_a_bad_profile_or_a_missing_file_ends_with_the_reason_and_status_2(tmp_path, capsys):
    bad = tmp_path / "bad.json"
    bad.write_text('{"format": 1}', encoding="utf8")
    assert main(["check", str(bad)]) == 2
    assert "missing key" in capsys.readouterr().err
    assert main(["render", str(tmp_path / "none.png"), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1"]) == 2
    assert main(["render", str(tmp_path / "none.png"), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "3"]) == 2


def test_check_and_effects_say_what_is_there(capsys):
    assert main(["check", EXAMPLE]) == 0
    assert "ok (test, 1 effects)" in capsys.readouterr().out
    assert main(["effects"]) == 0
    out = capsys.readouterr().out
    assert "colour-enhancement" in out and "vividness: 0.0 to 2.0" in out
    assert "https://effectindex.com/effects/colour-enhancement" in out
    assert "period: 2.0 to 30.0, default 4.0 (character, steady)" in out
    assert "swell: 0.0 to 1.0, default 0.0 (character)." in out


def test_effects_json_lists_each_effect_by_name_with_its_parameters(capsys):
    import json

    assert main(["effects", "--json"]) == 0
    listed = json.loads(capsys.readouterr().out)
    assert [item["name"] for item in listed] == sorted(item["name"] for item in listed)
    colour = next(item for item in listed if item["name"] == "colour-enhancement")
    assert colour["built_to"] == "https://effectindex.com/effects/colour-enhancement"
    assert colour["flicker"] is False
    (vividness,) = colour["params"]
    assert (vividness["name"], vividness["low"], vividness["high"], vividness["default"], vividness["strength"]) == (
        "vividness", 0.0, 2.0, 0.0, True,
    )
    assert vividness["does"].startswith("A colour far from")


def test_opting_in_to_flicker_prints_the_warning(tmp_path, capsys):
    source = tmp_path / "in.png"
    main(["synth", "chart", str(source)])
    main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--allow-flicker"])
    assert "seizures" in capsys.readouterr().err


def test_rise_on_a_folder_of_frames_gives_the_librarys_frames(tmp_path):
    source, target = tmp_path / "clip", tmp_path / "out"
    assert main(["synth", "disc", str(source)]) == 0
    assert main(["render", str(source), "-o", str(target), "-p", EXAMPLE, "-i", "1", "--fps", "24", "--rise", "0.5"]) == 0
    expected = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24, rise=0.5))
    plain = list(render(synth.disc(), load_profile(EXAMPLE), 1, fps=24))
    written = [io.read_image(p) for p in io.frame_paths(target)]
    assert len(written) == len(expected) == 24
    assert all(np.array_equal(w, e) for w, e in zip(written, expected))
    assert not np.array_equal(written[3], plain[3]), "the rise changed nothing"


def test_rise_on_a_picture_or_below_0_ends_with_the_librarys_message_and_status_2(tmp_path, capsys):
    source = tmp_path / "in.png"
    assert main(["synth", "scene", str(source)]) == 0
    capsys.readouterr()
    assert main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--rise", "2"]) == 2
    assert "error: a rise is over seconds, so it needs a frame rate; a still picture has none" in capsys.readouterr().err
    assert not (tmp_path / "o.png").exists()
    clip = tmp_path / "clip"
    assert main(["synth", "disc", str(clip)]) == 0
    capsys.readouterr()
    assert main(["render", str(clip), "-o", str(tmp_path / "out"), "-p", EXAMPLE, "-i", "1", "--fps", "24", "--rise", "-1"]) == 2
    assert "error: rise is a number of seconds from 0 up, not -1.0" in capsys.readouterr().err
    assert main(["render", str(source), "-o", str(tmp_path / "o.png"), "-p", EXAMPLE, "-i", "1", "--rise", "0"]) == 0
