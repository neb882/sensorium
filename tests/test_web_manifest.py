"""The page reads `web/effects.json` for every effect's name, range and default. `sensorium effects --json` is the
only thing that writes it, so this test fails when the file is not what the command prints now.

From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): `effects --json --output
FILE` writes the same text as UTF-8 bytes with plain line ends and no byte-order mark, so that PowerShell cannot write
it as UTF-16."""

import json

from PIL import Image

from conftest import ROOT
from sensorium.cli import main
from sensorium.effects import all_effects, register, unregister

MANIFEST = ROOT / "web/effects.json"


def printed(capsys):
    assert main(["effects", "--json"]) == 0
    return capsys.readouterr().out


def test_the_committed_list_is_exactly_what_the_command_prints_now(capsys):
    assert MANIFEST.read_text(encoding="utf8") == printed(capsys), (
        "run: uv run sensorium effects --json --output web/effects.json"
    )


def test_effects_json_output_writes_exact_utf8_lf_bytes_of_printed_json(tmp_path, capsys):
    expected = printed(capsys).encode("utf-8")
    target = tmp_path / "nested" / "effects.json"
    assert main(["effects", "--json", "--output", str(target)]) == 0
    assert capsys.readouterr().out == ""
    written = target.read_bytes()
    assert written == expected
    assert not written.startswith((b"\xff\xfe", b"\xfe\xff", b"\xef\xbb\xbf"))
    assert b"\r\n" not in written


def test_the_list_holds_every_effect_with_its_parameters_in_declared_order(capsys):
    listed = json.loads(printed(capsys))
    effects = all_effects()
    assert [item["name"] for item in listed] == sorted(effects)
    for item in listed:
        effect = effects[item["name"]]
        assert list(item) == ["name", "title", "summary", "flicker", "built_to", "index", "params"]
        assert item["title"] == effect.title
        assert item["summary"] == effect.summary
        assert item["flicker"] is effect.flicker
        assert item["built_to"] == effect.describes()
        # WB-45: the address of the Effect Index entry, or null where the Index has none (a plain name).
        assert item["index"] == (f"https://effectindex.com/effects/{item['name']}" if effect.index_entry else None)
        assert [list(p) for p in item["params"]] == [["name", "low", "high", "default", "does", "strength", "steady"]] * len(effect.params)
        assert [(p["name"], p["low"], p["high"], p["default"], p["does"], p["strength"], p["steady"]) for p in item["params"]] == [
            (p.name, p.low, p.high, p.default, p.does, p.strength, p.steady) for p in effect.params
        ]


def test_the_output_is_indented_json_ending_in_one_newline(capsys):
    text = printed(capsys)
    assert text.endswith("]\n") and not text.endswith("\n\n")
    assert text == json.dumps(json.loads(text), indent=2, ensure_ascii=False) + "\n"


def test_words_outside_ascii_are_written_as_they_are(capsys):
    from conftest import Echo

    class Accent(Echo):
        name = "test-accent"
        summary = "A café of light."

    register(Accent)
    try:
        assert "A café of light." in printed(capsys)
    finally:
        unregister(Accent.name)


def test_an_effect_that_can_flash_comes_out_with_flicker_true_and_the_others_false(capsys):
    from conftest import Flash

    register(Flash)
    try:
        listed = {item["name"]: item for item in json.loads(printed(capsys))}
    finally:
        unregister(Flash.name)
    assert listed["test-flash"]["flicker"] is True
    assert listed["colour-enhancement"]["flicker"] is False


def test_each_listed_profile_has_the_preview_its_button_shows():
    folder = ROOT / "web/profiles/previews"
    listed = json.loads((ROOT / "web/profiles/index.json").read_text(encoding="utf8"))
    names = {entry if isinstance(entry, str) else entry["name"] for entry in listed}
    # "none" is the hillside the page opens on; "moss" is the button of another scene to start from (WB-62).
    assert {file.stem for file in folder.iterdir()} == names | {"none", "moss"}, "run: node tools/page_previews.mjs"
    for file in folder.iterdir():
        with Image.open(file) as picture:
            assert picture.size == (384, 216), file.name
