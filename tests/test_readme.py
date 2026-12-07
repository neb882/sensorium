"""The README's pictures, and what the README must keep saying. The page's own words are held elsewhere
(`web/tests/`); the pictures are made by `tools/readme_pictures.py` and `tools/readme_screenshots.mjs`."""

import importlib.util
import re
import shutil

import pytest

from conftest import ROOT

README = (ROOT / "README.md").read_text(encoding="utf8")
IMAGES = ROOT / "docs" / "images"
# `![words](path)`, wherever it sits, including inside a link. The words may run over lines.
PICTURE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")
LINK = re.compile(r"(?<!!)\[[^\]]*\]\(([^)\s]+)\)")
ONE_MEGABYTE = 1_000_000
LEAST_WORDS = 40


def pictures():
    return [(" ".join(alt.split()), target) for alt, target in PICTURE.findall(README)]


def flat(text):
    return " ".join(text.lower().split())


def test_the_readme_links_its_pictures():
    # Without this the other checks could pass over nothing.
    targets = {target for _, target in pictures()}
    assert {"docs/images/effects.jpg", "docs/images/page.jpg", "docs/images/phone.jpg", "docs/images/profiles.jpg"} <= targets


def test_every_picture_the_readme_links_exists_and_is_under_a_megabyte():
    for _, target in pictures():
        assert not target.startswith(("http:", "https:", "/")), f"{target}: only relative links"
        path = ROOT / target
        assert path.is_file(), f"{target} is linked and not in the repository"
        assert path.stat().st_size < ONE_MEGABYTE, f"{target} is {path.stat().st_size} bytes, over a megabyte"


def test_every_picture_has_words_for_someone_who_cannot_see_it():
    for alt, target in pictures():
        assert len(alt) >= LEAST_WORDS, f"{target}: its words are {len(alt)} characters, under {LEAST_WORDS}"


def test_every_file_the_readme_links_exists():
    for target in LINK.findall(README):
        if target.startswith(("http:", "https:", "#")):
            continue
        assert (ROOT / target.split("#")[0]).exists(), f"{target} is linked and not in the repository"


def test_the_photograph_names_its_licence_and_its_source():
    text = (IMAGES / "README.md").read_text(encoding="utf8")
    assert (IMAGES / "source.png").is_file()
    assert "CC0" in text, "the photograph's licence is not named"
    assert re.search(r"https://commons\.wikimedia\.org/wiki/File:\S+", text), "the photograph's source address is not given"
    assert "Author" in text and "W.carter" in text, "the photograph's author is not named"


def test_the_forest_frame_names_its_licence_and_its_source():
    text = (IMAGES / "README.md").read_text(encoding="utf8")
    assert (IMAGES / "forest.png").is_file()
    section = text[text.index("## The forest frame"):]
    section = section[: section.index("\n## ", 1)]
    assert "CC0" in section, "the forest frame's licence is not named"
    assert "https://archive.org/details/postfire15years" in section, "the forest frame's source address is not given"
    assert "postfire2.webm" in section, "the video the frame is taken from is not named"


def test_the_readme_still_says_it_is_an_approximation_that_nobody_has_rated():
    text = flat(README)
    assert "approximation" in text
    assert "nobody has rated it" in text
    assert "gives no information on taking anything" in text


def test_the_readme_no_longer_says_changing_sound_is_not_built():
    # Moved here from tests/test_sound_files.py, so that the quick path of CI (a change to documents only) runs it
    # without the tests that need ffmpeg.
    text = " ".join(README.split())
    assert "Changing a video's sound is not built yet" not in text
    assert "unless a profile's `sound` list changes it" in text and "loudness guard" in text and "eleven sound effects are built" in text and "`static`" in text and "`auditory-misinterpretation`" in text and "`auditory-enhancement`" in text and "`orbit`" in text and "`pulse`" in text and "`knocks`" in text and "`heartbeat`" in text and "`tinnitus`" in text
    assert "the largest single sample is not" in text and "a `.mkv` file holds both" in text


# ---- tools/readme_pictures.py ----


@pytest.fixture(scope="module")
def script():
    spec = importlib.util.spec_from_file_location("readme_pictures", ROOT / "tools" / "readme_pictures.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture
def settings(script, monkeypatch):
    """A copy of the script's table that a test may change."""
    table = dict(script.SETTINGS)
    monkeypatch.setattr(script, "SETTINGS", table)
    return table


def make_pictures(script, folder):
    folder.mkdir()
    shutil.copy(IMAGES / "source.png", folder / "source.png")
    source = script.read_image(folder / "source.png")
    script.make_effects(source, folder)
    return {name: (folder / name).read_bytes() for name in ("effects.jpg",)}


def test_the_script_gives_the_same_bytes_twice(script, tmp_path):
    first = make_pictures(script, tmp_path / "one")
    second = make_pictures(script, tmp_path / "two")
    assert first == second
    assert all(len(data) < ONE_MEGABYTE for data in first.values())
    # The grid is a JPEG under the limit for a new file (tests/test_file_sizes.py), so that a tile more does not
    # push it over: as a PNG it grew past the size on record when `contrast` was added.
    assert first["effects.jpg"][:3] == b"\xff\xd8\xff" and len(first["effects.jpg"]) < 400_000


def test_an_effect_without_a_setting_stops_the_script_and_is_named(script, settings, tmp_path):
    del settings["visual-haze"]
    with pytest.raises(SystemExit, match=r"visual-haze.*SETTINGS|SETTINGS.*visual-haze"):
        make_pictures(script, tmp_path / "out")


def test_a_setting_for_a_name_that_is_not_an_effect_stops_the_script(script, settings, tmp_path):
    settings["not-an-effect"] = {"amount": 1.0}
    with pytest.raises(SystemExit, match="not-an-effect"):
        make_pictures(script, tmp_path / "out")


def test_a_setting_that_changes_the_picture_too_little_stops_the_script(script, settings, tmp_path):
    settings["colour-enhancement"] = {"vividness": 0.01}
    with pytest.raises(SystemExit, match="colour-enhancement.*Raise its setting"):
        make_pictures(script, tmp_path / "out")


def test_an_effect_marked_as_doing_nothing_to_a_still_is_checked(script, settings, tmp_path):
    settings["colour-enhancement"] = None
    with pytest.raises(SystemExit, match="colour-enhancement.*does"):
        make_pictures(script, tmp_path / "out")


def test_the_readme_names_each_effect_left_out_of_the_grid_as_seen_in_video_only(script):
    left_out = [name for name, setting in script.SETTINGS.items() if setting is None]
    assert left_out, "no effect is marked as doing nothing to a still"
    text = flat(README)
    assert "seen in video only" in text
    for name in left_out:
        assert name in text, f"{name} does nothing to a still and the README does not say so"
